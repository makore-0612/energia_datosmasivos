'''
Implementaciones propias para el grafo de similitud de precios (Fase 2a).

Contiene la estandarización de series, LSH con hiperplanos aleatorios en bandas y filas, vecinos más cercanos
exactos y aproximados, la construcción del grafo kNN y PageRank por iteración de potencia. Cada función se valida
contra una referencia en tests/test_similitud.py y en el notebook 03.

Dueño: persona A. La persona B importa pagerank() para el grafo de co-congestión.
'''
import numpy as np
import scipy.sparse as sp


# ---------------------------------------------------------------- similitud
def estandarizar(M):
    '''
    Función que estandariza cada serie (z-score con desviación estándar poblacional) y la pone como renglón

    inputs:
    --------
        M (numpy.ndarray | pandas.DataFrame): Matriz hora × nodo

    outputs:
    --------
        numpy.ndarray: Matriz nodo × hora en float64 donde cada renglón tiene media 0 y desviación 1, de modo que
                       el producto punto entre dos renglones dividido entre el número de horas es su correlación
    '''
    X = np.asarray(M, dtype = np.float64).T
    X = X - X.mean(axis = 1, keepdims = True)
    return X / X.std(axis = 1, keepdims = True)


def correlacion_pares(Z, i, j):
    '''
    Función que calcula la correlación de Pearson de una lista de pares a partir de series estandarizadas

    inputs:
    --------
        Z (numpy.ndarray): Series estandarizadas, nodo × hora
        i (numpy.ndarray): Índices del primer nodo de cada par
        j (numpy.ndarray): Índices del segundo nodo de cada par

    outputs:
    --------
        numpy.ndarray: Correlación de cada par
    '''
    salida = np.empty(len(i))
    for inicio in range(0, len(i), 200_000):                 # por bloques, para no crear matrices enormes
        a, b = i[inicio:inicio + 200_000], j[inicio:inicio + 200_000]
        salida[inicio:inicio + 200_000] = np.einsum('ij,ij->i', Z[a], Z[b]) / Z.shape[1]
    return salida


# ---------------------------------------------------------------- LSH con hiperplanos aleatorios
def firmas_hiperplanos(Z, n_planos, semilla = 42):
    '''
    Función que calcula la firma de signo de cada serie frente a hiperplanos aleatorios

    inputs:
    --------
        Z (numpy.ndarray): Series estandarizadas, nodo × hora
        n_planos (int): Número de hiperplanos (bits de la firma) = bandas × filas
        semilla (int): Semilla de los hiperplanos

    outputs:
    --------
        numpy.ndarray: Matriz booleana nodo × n_planos; el bit es True si la serie queda del lado positivo
    '''
    rng = np.random.default_rng(semilla)
    planos = rng.standard_normal((Z.shape[1], n_planos))
    return (Z @ planos) >= 0


def lsh_candidatos(firmas, bandas, filas):
    '''
    Función que agrupa las firmas por bandas y devuelve los pares que coinciden en al menos una banda

    inputs:
    --------
        firmas (numpy.ndarray): Firmas booleanas nodo × (bandas · filas)
        bandas (int): Número de bandas
        filas (int): Bits por banda

    outputs:
    --------
        tuple: (i, j) arreglos con los pares candidatos únicos, con i < j
    '''
    if filas > 62:
        raise ValueError('Cada banda se codifica en un entero de 64 bits: usa como máximo 62 filas por banda')
    n = firmas.shape[0]
    pesos = (1 << np.arange(filas, dtype = np.int64))
    codigos = []
    for b in range(bandas):
        llave = firmas[:, b * filas:(b + 1) * filas].astype(np.int64) @ pesos    # cubeta de cada nodo en la banda
        orden = np.argsort(llave, kind = 'stable')
        llave_ordenada = llave[orden]
        cortes = np.flatnonzero(np.diff(llave_ordenada)) + 1
        for grupo in np.split(orden, cortes):
            if len(grupo) > 1:
                a, c = np.triu_indices(len(grupo), 1)
                x, y = np.minimum(grupo[a], grupo[c]), np.maximum(grupo[a], grupo[c])
                codigos.append(x.astype(np.int64) * n + y)
    if not codigos:
        return np.array([], dtype = np.int64), np.array([], dtype = np.int64)
    unicos = np.unique(np.concatenate(codigos))
    return unicos // n, unicos % n


def probabilidad_lsh(rho, bandas, filas):
    '''
    Función que da la probabilidad teórica de que un par con correlación rho sea candidato (curva S)

    inputs:
    --------
        rho (numpy.ndarray): Correlación (coseno) del par
        bandas (int): Número de bandas
        filas (int): Bits por banda

    outputs:
    --------
        numpy.ndarray: 1 − (1 − s^filas)^bandas, con s = 1 − arccos(rho) / π la probabilidad de coincidir en un bit
    '''
    s = 1 - np.arccos(np.clip(rho, -1, 1)) / np.pi
    return 1 - (1 - s ** filas) ** bandas


# ---------------------------------------------------------------- vecinos más cercanos
def knn_exacto(C, k):
    '''
    Función que encuentra los k vecinos de mayor correlación de cada nodo a partir de la matriz completa

    inputs:
    --------
        C (numpy.ndarray): Matriz de correlaciones nodo × nodo
        k (int): Número de vecinos

    outputs:
    --------
        numpy.ndarray: Índices de los k vecinos de cada nodo, ordenados de mayor a menor correlación
    '''
    D = C.copy()
    np.fill_diagonal(D, -np.inf)
    idx = np.argpartition(-D, k, axis = 1)[:, :k]
    orden = np.argsort(-np.take_along_axis(D, idx, axis = 1), axis = 1)
    return np.take_along_axis(idx, orden, axis = 1)


def knn_desde_candidatos(Z, i, j, k):
    '''
    Función que encuentra los k vecinos de cada nodo revisando solo los pares candidatos de LSH

    inputs:
    --------
        Z (numpy.ndarray): Series estandarizadas, nodo × hora
        i (numpy.ndarray): Primer nodo de cada par candidato
        j (numpy.ndarray): Segundo nodo de cada par candidato
        k (int): Número de vecinos

    outputs:
    --------
        list: Para cada nodo, arreglo con hasta k vecinos ordenados de mayor a menor correlación
    '''
    rho = correlacion_pares(Z, i, j)
    origen = np.concatenate([i, j])
    destino = np.concatenate([j, i])
    valor = np.concatenate([rho, rho])
    orden = np.lexsort((-valor, origen))                       # por nodo y, dentro de él, de mayor a menor
    origen, destino = origen[orden], destino[orden]
    cortes = np.searchsorted(origen, np.arange(Z.shape[0] + 1))
    return [destino[cortes[n]:cortes[n + 1]][:k] for n in range(Z.shape[0])]


def recall_vecinos(exactos, aproximados):
    '''
    Función que mide qué fracción de los vecinos exactos recupera un método aproximado (recall@k)

    inputs:
    --------
        exactos (numpy.ndarray): Vecinos exactos, nodo × k
        aproximados (list): Vecinos aproximados de cada nodo

    outputs:
    --------
        float: Promedio sobre nodos de |exactos ∩ aproximados| / k
    '''
    k = exactos.shape[1]
    return float(np.mean([len(set(e) & set(a)) / k for e, a in zip(exactos, aproximados)]))


# ---------------------------------------------------------------- grafo y PageRank
def grafo_knn(C, k):
    '''
    Función que arma el grafo kNN simetrizado: hay arista si j está entre los k vecinos de i o i entre los de j

    inputs:
    --------
        C (numpy.ndarray): Matriz de correlaciones nodo × nodo
        k (int): Número de vecinos

    outputs:
    --------
        scipy.sparse.csr_matrix: Matriz de adyacencia simétrica con la correlación como peso (solo pesos positivos)
    '''
    n = C.shape[0]
    vecinos = knn_exacto(C, k)
    filas = np.repeat(np.arange(n), k)
    columnas = vecinos.ravel()
    A = sp.coo_matrix((np.ones(len(filas)), (filas, columnas)), shape = (n, n)).tocsr()
    A = ((A + A.T) > 0).astype(np.float64)                     # unión de las dos direcciones
    A = A.multiply((C + C.T) / 2).tocsr()                     # corrcoef puede no ser simétrica por redondeo
    A.data[A.data <= 0] = 0                                    # una correlación negativa no es similitud
    A.eliminate_zeros()
    return A


def pagerank(A, beta = 0.85, tol = 1e-10, max_iter = 1000, teletransporte = None):
    '''
    Función que calcula PageRank por iteración de potencia con teletransporte y manejo de nodos colgantes

    inputs:
    --------
        A (scipy.sparse matrix | numpy.ndarray): Adyacencia con pesos no negativos; A[i, j] es el peso de i → j
        beta (float): Probabilidad de seguir una arista (1 − beta es la de teletransportarse)
        tol (float): Tolerancia en norma L1 entre iteraciones consecutivas
        max_iter (int): Máximo de iteraciones
        teletransporte (numpy.ndarray): Distribución de teletransporte; None la hace uniforme

    outputs:
    --------
        tuple: (r, iteraciones) con r el vector de PageRank que suma 1
    '''
    A = sp.csr_matrix(A, dtype = np.float64)
    n = A.shape[0]
    v = np.full(n, 1 / n) if teletransporte is None else np.asarray(teletransporte, dtype = np.float64) / np.sum(teletransporte)
    salida = np.asarray(A.sum(axis = 1)).ravel()
    colgante = salida == 0
    inversa = np.where(colgante, 0, 1 / np.where(colgante, 1, salida))
    MT = sp.diags(inversa) @ A                                 # renglones normalizados: probabilidad de ir de i a j
    r = v.copy()
    for iteracion in range(1, max_iter + 1):
        # La masa de los colgantes se reparte según el teletransporte, como networkx con dangling = None
        nuevo = beta * (MT.T @ r + r[colgante].sum() * v) + (1 - beta) * v
        if np.abs(nuevo - r).sum() < tol:
            return nuevo, iteracion
        r = nuevo
    return r, max_iter
