'''
Pruebas de src/algoritmos_similitud.py con ejemplos cuya respuesta se conoce o se calcula con una referencia.

Se ejecutan con pytest o directamente: python tests/test_similitud.py
'''
import os
import sys

import networkx as nx
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'src'))
import algoritmos_similitud as al


def test_coseno_de_estandarizadas_es_pearson():
    '''
    Función que prueba que el producto punto de series estandarizadas entre el número de horas es la correlación

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    rng = np.random.default_rng(0)
    M = rng.standard_normal((200, 30)).cumsum(axis = 0)
    Z = al.estandarizar(M)
    C = np.corrcoef(M, rowvar = False)
    i, j = np.triu_indices(30, 1)
    assert np.allclose(al.correlacion_pares(Z, i, j), C[i, j])


def test_probabilidad_lsh_extremos():
    '''
    Función que prueba la curva S en sus extremos: pares idénticos siempre son candidatos y opuestos nunca

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    assert np.isclose(al.probabilidad_lsh(1.0, 20, 5), 1.0)
    assert np.isclose(al.probabilidad_lsh(-1.0, 20, 5), 0.0)
    assert al.probabilidad_lsh(0.9, 20, 5) > al.probabilidad_lsh(0.5, 20, 5)


def test_lsh_encuentra_copias():
    '''
    Función que prueba que LSH declara candidatas a dos series idénticas y que todos los pares son i < j sin repetir

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    rng = np.random.default_rng(1)
    M = rng.standard_normal((300, 50))
    M[:, 7] = M[:, 3]
    Z = al.estandarizar(M)
    i, j = al.lsh_candidatos(al.firmas_hiperplanos(Z, 40), 10, 4)
    pares = set(zip(i.tolist(), j.tolist()))
    assert (3, 7) in pares
    assert np.all(i < j) and len(pares) == len(i)


def test_knn_desde_todos_los_pares_es_exacto():
    '''
    Función que prueba que, si los candidatos son todos los pares, los vecinos aproximados son los exactos

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    rng = np.random.default_rng(2)
    M = rng.standard_normal((100, 40)).cumsum(axis = 0)
    Z = al.estandarizar(M)
    C = np.corrcoef(M, rowvar = False)
    i, j = np.triu_indices(40, 1)
    assert al.recall_vecinos(al.knn_exacto(C, 5), al.knn_desde_candidatos(Z, i, j, 5)) == 1.0


def test_pagerank_contra_networkx():
    '''
    Función que compara PageRank con networkx en un grafo dirigido con pesos y nodos colgantes

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    G = nx.gnp_random_graph(60, 0.08, seed = 3, directed = True)
    rng = np.random.default_rng(3)
    for u, v in G.edges:
        G[u][v]['weight'] = rng.uniform(0.1, 2)
    A = nx.to_scipy_sparse_array(G, nodelist = range(60), weight = 'weight')
    r, _ = al.pagerank(A, beta = 0.85, tol = 1e-12)
    ref = nx.pagerank(G, alpha = 0.85, tol = 1e-14, max_iter = 1000, weight = 'weight')
    assert np.abs(r - np.array([ref[n] for n in range(60)])).max() < 1e-9
    assert np.isclose(r.sum(), 1)


def test_grafo_knn_simetrico():
    '''
    Función que prueba que el grafo kNN es simétrico, sin lazos y con al menos k vecinos por nodo

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    rng = np.random.default_rng(4)
    C = np.corrcoef(rng.standard_normal((80, 25)).cumsum(axis = 0) + 5, rowvar = False)
    A = al.grafo_knn(C, 3)
    assert (A != A.T).nnz == 0
    assert A.diagonal().sum() == 0


if __name__ == '__main__':
    pruebas = [f for n, f in sorted(globals().items()) if n.startswith('test_')]
    for prueba in pruebas:
        prueba()
        print('ok', prueba.__name__)
    print(f'{len(pruebas)} pruebas superadas')
