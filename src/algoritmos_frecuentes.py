'''
Algoritmos de itemsets frecuentes y reglas de asociación implementados a mano para el proyecto
de co-congestión de los precios nodales del SEN (Datos Masivos II, IIMAS-UNAM).

Contenido:
    - soporte_absoluto: convierte un soporte relativo en un conteo mínimo.
    - contar_items: conteo de ítems individuales (primera pasada de todos los algoritmos).
    - apriori: A-Priori por niveles con poda por subconjuntos.
    - pcy_pares: algoritmo de Park, Chen y Yu para pares, con tabla hash y bitmap.
    - son: algoritmo de Savasere, Omiecinski y Navathe por fragmentos.
    - reglas_asociacion: reglas con soporte, confianza y lift a partir de los itemsets frecuentes.
    - canastas_a_onehot / itemsets_desde_mlxtend: puente con mlxtend para validar.

Convenciones:
    - Una canasta es una lista (o conjunto) de ítems de texto; las canastas repetidas cuentan por separado.
    - Los itemsets se representan como frozenset y los resultados como dict {frozenset: conteo}.
    - El soporte mínimo se da como conteo absoluto (int >= 1) o como fracción (float en (0, 1]).

Referencia: Leskovec, Rajaraman y Ullman (2020), Mining of Massive Datasets, cap. 6.
'''
import math
import time
from collections import Counter
from itertools import combinations


def soporte_absoluto(soporte_min, n_canastas):
    '''
    Función que convierte un soporte mínimo en un conteo absoluto de canastas

    inputs:
    --------
        soporte_min (int | float): Conteo mínimo (int >= 1) o fracción de canastas (float en (0, 1])
        n_canastas (int): Número total de canastas

    outputs:
    --------
        int: Número mínimo de canastas en las que debe aparecer un itemset para ser frecuente
    '''
    if isinstance(soporte_min, float):
        if not 0 < soporte_min <= 1:
            raise ValueError('el soporte relativo debe estar en (0, 1]')
        return max(1, math.ceil(soporte_min * n_canastas - 1e-9))
    if soporte_min < 1:
        raise ValueError('el soporte absoluto debe ser al menos 1')
    return int(soporte_min)


def _normalizar_canastas(canastas):
    '''
    Función que convierte las canastas en tuplas ordenadas y sin ítems repetidos

    inputs:
    --------
        canastas (iterable): Canastas como listas, tuplas, conjuntos o arreglos de ítems

    outputs:
    --------
        list: Lista de tuplas ordenadas
    '''
    return [tuple(sorted(set(c))) for c in canastas]


def contar_items(canastas):
    '''
    Función que cuenta en cuántas canastas aparece cada ítem

    inputs:
    --------
        canastas (iterable): Canastas como colecciones de ítems

    outputs:
    --------
        collections.Counter: Conteo por ítem
    '''
    conteo = Counter()
    for c in canastas:
        conteo.update(set(c))
    return conteo


def _generar_candidatos(frecuentes_previos, k):
    '''
    Función que genera los candidatos de tamaño k uniendo itemsets frecuentes de tamaño k - 1
    que comparten sus primeros k - 2 ítems, y poda los que tienen algún subconjunto no frecuente

    inputs:
    --------
        frecuentes_previos (set): Itemsets frecuentes de tamaño k - 1 como tuplas ordenadas
        k (int): Tamaño de los candidatos

    outputs:
    --------
        set: Candidatos de tamaño k como tuplas ordenadas
    '''
    previos = sorted(frecuentes_previos)
    candidatos = set()
    for i in range(len(previos)):
        a = previos[i]
        for j in range(i + 1, len(previos)):
            b = previos[j]
            if a[:-1] != b[:-1]:
                break          # la lista está ordenada: ya no hay más con el mismo prefijo
            candidato = a + (b[-1],)
            if all(s in frecuentes_previos for s in combinations(candidato, k - 1)):
                candidatos.add(candidato)
    return candidatos


def _contar_candidatos(canastas, candidatos, k, items_utiles):
    '''
    Función que cuenta los candidatos de tamaño k en las canastas. En cada canasta elige la estrategia
    más barata: enumerar sus combinaciones de tamaño k o recorrer la lista de candidatos

    inputs:
    --------
        canastas (list): Canastas como tuplas ordenadas
        candidatos (set): Candidatos de tamaño k como tuplas ordenadas
        k (int): Tamaño de los candidatos
        items_utiles (set): Ítems que aparecen en algún candidato

    outputs:
    --------
        collections.Counter: Conteo por candidato
    '''
    conteo = Counter()
    if not candidatos:
        return conteo
    lista_candidatos = None
    for c in canastas:
        filtrada = tuple(x for x in c if x in items_utiles)
        if len(filtrada) < k:
            continue
        if math.comb(len(filtrada), k) <= len(candidatos):
            for comb in combinations(filtrada, k):
                if comb in candidatos:
                    conteo[comb] += 1
        else:
            if lista_candidatos is None:
                lista_candidatos = list(candidatos)
            conjunto = set(filtrada)
            for cand in lista_candidatos:
                if all(x in conjunto for x in cand):
                    conteo[cand] += 1
    return conteo


def apriori(canastas, soporte_min, k_max = None):
    '''
    Función que encuentra los itemsets frecuentes con el algoritmo A-Priori: una pasada por nivel,
    generando los candidatos de tamaño k a partir de los frecuentes de tamaño k - 1

    inputs:
    --------
        canastas (iterable): Canastas como colecciones de ítems
        soporte_min (int | float): Soporte mínimo absoluto (int) o relativo (float)
        k_max (int | None): Tamaño máximo de los itemsets; None no pone límite

    outputs:
    --------
        tuple: (dict {frozenset: conteo} con todos los itemsets frecuentes,
                dict con el umbral usado, el número de candidatos y de frecuentes por nivel y el tiempo)
    '''
    inicio = time.perf_counter()
    canastas = _normalizar_canastas(canastas)
    s = soporte_absoluto(soporte_min, len(canastas))
    conteo_1 = contar_items(canastas)
    frecuentes = {frozenset([i]): n for i, n in conteo_1.items() if n >= s}
    previos = {(i,) for i, n in conteo_1.items() if n >= s}
    info = {'soporte_abs': s, 'candidatos': {1: len(conteo_1)}, 'frecuentes': {1: len(previos)}}
    k = 2
    while previos and (k_max is None or k <= k_max):
        candidatos = _generar_candidatos(previos, k)
        info['candidatos'][k] = len(candidatos)
        items_utiles = {x for cand in candidatos for x in cand}
        conteo_k = _contar_candidatos(canastas, candidatos, k, items_utiles)
        previos = {cand for cand, n in conteo_k.items() if n >= s}
        info['frecuentes'][k] = len(previos)
        frecuentes.update({frozenset(cand): conteo_k[cand] for cand in previos})
        k += 1
    info['segundos'] = time.perf_counter() - inicio
    return frecuentes, info


def _hash_par(i, j, n_buckets):
    '''
    Función hash determinista para un par de identificadores enteros (i < j)

    inputs:
    --------
        i (int): Identificador del primer ítem
        j (int): Identificador del segundo ítem
        n_buckets (int): Número de buckets de la tabla hash

    outputs:
    --------
        int: Bucket asignado al par
    '''
    return (i * 1_000_003 + j * 7_919) % n_buckets


def pcy_pares(canastas, soporte_min, n_buckets = 50_021):
    '''
    Función que encuentra los pares frecuentes con el algoritmo PCY. En la primera pasada cuenta los ítems
    y, en una tabla hash, el número de pares que cae en cada bucket; los buckets frecuentes se resumen en un
    bitmap. En la segunda pasada solo cuenta los pares de ítems frecuentes cuyo bucket es frecuente

    inputs:
    --------
        canastas (iterable): Canastas como colecciones de ítems
        soporte_min (int | float): Soporte mínimo absoluto (int) o relativo (float)
        n_buckets (int): Número de buckets de la tabla hash (de preferencia primo)

    outputs:
    --------
        tuple: (dict {frozenset: conteo} con los ítems y pares frecuentes,
                dict con estadísticas: buckets frecuentes, pares candidatos de A-Priori y de PCY,
                bytes del bitmap y tiempos de cada pasada)
    '''
    inicio = time.perf_counter()
    canastas = _normalizar_canastas(canastas)
    s = soporte_absoluto(soporte_min, len(canastas))

    # Identificadores enteros para que el hash sea determinista (hash() de Python cambia entre sesiones)
    universo = sorted({x for c in canastas for x in c})
    ident = {x: n for n, x in enumerate(universo)}

    # Pasada 1: conteo de ítems y de buckets
    conteo_1 = Counter()
    buckets = [0] * n_buckets
    for c in canastas:
        conteo_1.update(c)
        ids = [ident[x] for x in c]
        for a, b in combinations(ids, 2):
            buckets[_hash_par(a, b, n_buckets)] += 1
    t_pasada_1 = time.perf_counter() - inicio

    # Entre pasadas: bitmap de buckets frecuentes (1 bit por bucket)
    bitmap = bytearray((n_buckets + 7) // 8)
    for n, total in enumerate(buckets):
        if total >= s:
            bitmap[n >> 3] |= 1 << (n & 7)
    n_buckets_frecuentes = sum(1 for total in buckets if total >= s)
    del buckets
    frecuentes_1 = {x for x, n in conteo_1.items() if n >= s}

    def bucket_frecuente(a, b):
        '''
        Función que consulta en el bitmap si el bucket del par (a, b) es frecuente

        inputs:
        --------
            a (int): Identificador del primer ítem
            b (int): Identificador del segundo ítem (a < b)

        outputs:
        --------
            int: 1 si el bucket es frecuente y 0 si no
        '''
        h = _hash_par(a, b, n_buckets)
        return (bitmap[h >> 3] >> (h & 7)) & 1

    # Pasada 2: solo pares de ítems frecuentes en buckets frecuentes
    inicio_2 = time.perf_counter()
    conteo_2 = Counter()
    pares_vistos_apriori = set()
    for c in canastas:
        filtrada = [x for x in c if x in frecuentes_1]
        for x, y in combinations(filtrada, 2):
            pares_vistos_apriori.add((x, y))
            if bucket_frecuente(ident[x], ident[y]):
                conteo_2[(x, y)] += 1
    t_pasada_2 = time.perf_counter() - inicio_2

    ids_frec = sorted(ident[x] for x in frecuentes_1)
    candidatos_pcy_posibles = sum(1 for a, b in combinations(ids_frec, 2) if bucket_frecuente(a, b))
    frecuentes = {frozenset([x]): conteo_1[x] for x in frecuentes_1}
    frecuentes.update({frozenset(p): n for p, n in conteo_2.items() if n >= s})
    info = {'soporte_abs': s,
            'n_buckets': n_buckets,
            'buckets_frecuentes': n_buckets_frecuentes,
            'items_frecuentes': len(frecuentes_1),
            'pares_candidatos_apriori': math.comb(len(frecuentes_1), 2),
            'pares_candidatos_pcy': candidatos_pcy_posibles,
            'pares_contados_apriori': len(pares_vistos_apriori),
            'pares_contados_pcy': len(conteo_2),
            'pares_frecuentes': sum(1 for n in conteo_2.values() if n >= s),
            'bytes_bitmap': len(bitmap),
            'segundos_pasada_1': t_pasada_1,
            'segundos_pasada_2': t_pasada_2,
            'segundos': time.perf_counter() - inicio}
    return frecuentes, info


def son(fragmentos, soporte_min, k_max = None):
    '''
    Función que encuentra los itemsets frecuentes con el algoritmo SON. Fase 1: A-Priori en cada fragmento
    con el umbral escalado al tamaño del fragmento; la unión de los frecuentes locales son los candidatos.
    Fase 2: una pasada sobre todas las canastas para contar los candidatos y quedarse con los frecuentes globales.
    No hay falsos negativos: un itemset frecuente en el total es frecuente en al menos un fragmento

    inputs:
    --------
        fragmentos (list): Lista de fragmentos; cada fragmento es una lista de canastas
        soporte_min (int | float): Soporte mínimo global, absoluto (int) o relativo (float)
        k_max (int | None): Tamaño máximo de los itemsets; None no pone límite

    outputs:
    --------
        tuple: (dict {frozenset: conteo} con los itemsets frecuentes globales,
                dict con el umbral global, los umbrales locales, los candidatos por fragmento,
                los candidatos totales, los falsos positivos eliminados y el tiempo)
    '''
    inicio = time.perf_counter()
    fragmentos = [_normalizar_canastas(f) for f in fragmentos]
    n_total = sum(len(f) for f in fragmentos)
    s = soporte_absoluto(soporte_min, n_total)

    # Fase 1: A-Priori local con umbral ceil(s * |fragmento| / N), calculado con enteros para evitar redondeos
    candidatos = set()
    umbrales_locales, candidatos_por_fragmento = [], []
    for f in fragmentos:
        if not f:
            umbrales_locales.append(None)
            candidatos_por_fragmento.append(0)
            continue
        s_local = max(1, -(-s * len(f) // n_total))
        locales, _ = apriori(f, s_local, k_max = k_max)
        umbrales_locales.append(s_local)
        candidatos_por_fragmento.append(len(locales))
        candidatos.update(locales)

    # Fase 2: conteo global de los candidatos, agrupados por tamaño
    conteo = Counter()
    por_tamano = {}
    for cand in candidatos:
        por_tamano.setdefault(len(cand), set()).add(tuple(sorted(cand)))
    todas = [c for f in fragmentos for c in f]
    for k, cands in por_tamano.items():
        items_utiles = {x for cand in cands for x in cand}
        if k == 1:
            conteo_k = Counter()
            for c in todas:
                for x in c:
                    if (x,) in cands:
                        conteo_k[(x,)] += 1
        else:
            conteo_k = _contar_candidatos(todas, cands, k, items_utiles)
        conteo.update({frozenset(c): n for c, n in conteo_k.items()})

    frecuentes = {c: n for c, n in conteo.items() if n >= s}
    info = {'soporte_abs': s,
            'n_fragmentos': len(fragmentos),
            'umbrales_locales': umbrales_locales,
            'candidatos_por_fragmento': candidatos_por_fragmento,
            'candidatos_totales': len(candidatos),
            'falsos_positivos': len(candidatos) - len(frecuentes),
            'segundos': time.perf_counter() - inicio}
    return frecuentes, info


def reglas_asociacion(frecuentes, n_canastas, confianza_min = 0.0, lift_min = None, k_max_antecedente = None):
    '''
    Función que genera las reglas de asociación X -> Y a partir de los itemsets frecuentes. Para cada itemset
    frecuente I con |I| >= 2 y cada subconjunto propio no vacío X, se forma la regla X -> I \\ X con
    soporte = n(I) / N, confianza = n(I) / n(X) y lift = confianza / (n(Y) / N)

    inputs:
    --------
        frecuentes (dict): Itemsets frecuentes {frozenset: conteo}; debe ser cerrado bajo subconjuntos
        n_canastas (int): Número total de canastas N
        confianza_min (float): Confianza mínima de las reglas
        lift_min (float | None): Lift mínimo; None no filtra
        k_max_antecedente (int | None): Tamaño máximo del antecedente; None no pone límite

    outputs:
    --------
        pandas.DataFrame: Reglas con antecedente y consecuente (tuplas ordenadas), conteo, soporte,
                          confianza, lift e interés (confianza menos soporte del consecuente),
                          ordenadas por lift descendente
    '''
    import pandas as pd

    filas = []
    for itemset, n_i in frecuentes.items():
        if len(itemset) < 2:
            continue
        for r in range(1, len(itemset)):
            if k_max_antecedente is not None and r > k_max_antecedente:
                break
            for antecedente in combinations(sorted(itemset), r):
                X = frozenset(antecedente)
                Y = itemset - X
                if X not in frecuentes or Y not in frecuentes:
                    raise KeyError('los itemsets frecuentes no son cerrados bajo subconjuntos')
                confianza = n_i / frecuentes[X]
                soporte_y = frecuentes[Y] / n_canastas
                lift = confianza / soporte_y
                if confianza < confianza_min or (lift_min is not None and lift < lift_min):
                    continue
                filas.append({'antecedente': tuple(sorted(X)), 'consecuente': tuple(sorted(Y)),
                              'conteo': n_i, 'soporte': n_i / n_canastas, 'confianza': confianza,
                              'lift': lift, 'interes': confianza - soporte_y})
    columnas = ['antecedente', 'consecuente', 'conteo', 'soporte', 'confianza', 'lift', 'interes']
    reglas = pd.DataFrame(filas, columns = columnas)
    return reglas.sort_values(['lift', 'confianza', 'soporte'], ascending = False, ignore_index = True)


def canastas_a_onehot(canastas):
    '''
    Función que convierte las canastas en una matriz booleana canasta × ítem, el formato que usa mlxtend

    inputs:
    --------
        canastas (iterable): Canastas como colecciones de ítems

    outputs:
    --------
        pandas.DataFrame: Matriz booleana con una columna por ítem (ordenadas alfabéticamente)
    '''
    import numpy as np
    import pandas as pd

    canastas = _normalizar_canastas(canastas)
    universo = sorted({x for c in canastas for x in c})
    ident = {x: n for n, x in enumerate(universo)}
    matriz = np.zeros((len(canastas), len(universo)), dtype = bool)
    for fila, c in enumerate(canastas):
        matriz[fila, [ident[x] for x in c]] = True
    return pd.DataFrame(matriz, columns = universo)


def itemsets_desde_mlxtend(tabla, n_canastas):
    '''
    Función que convierte la salida de mlxtend (columnas support e itemsets) en el formato {frozenset: conteo}

    inputs:
    --------
        tabla (pandas.DataFrame): Salida de mlxtend.frequent_patterns.apriori o fpgrowth
        n_canastas (int): Número total de canastas

    outputs:
    --------
        dict: Itemsets frecuentes {frozenset: conteo}
    '''
    return {frozenset(i): int(round(s * n_canastas)) for s, i in zip(tabla['support'], tabla['itemsets'])}
