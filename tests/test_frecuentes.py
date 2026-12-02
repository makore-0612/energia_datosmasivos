'''
Pruebas de src/algoritmos_frecuentes.py con ejemplos de respuesta conocida (Mining of Massive Datasets, cap. 6)
y contra mlxtend cuando está instalado. Ejecutar desde la raíz del repositorio con: python -m pytest tests
'''
import os
import sys
import math
import random

import pytest

sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'src'))
from algoritmos_frecuentes import (soporte_absoluto, contar_items, apriori, pcy_pares, son,
                                   reglas_asociacion, canastas_a_onehot, itemsets_desde_mlxtend)


# Ejemplo 6.1 de MMDS: ocho canastas de palabras (sin repetidos y en minúsculas)
CANASTAS_MMDS = [
    ['cat', 'and', 'dog', 'bites'],
    ['yahoo', 'news', 'claims', 'a', 'cat', 'mated', 'with', 'a', 'dog', 'and', 'produced', 'viable', 'offspring'],
    ['cat', 'killer', 'likely', 'is', 'a', 'big', 'dog'],
    ['professional', 'free', 'advice', 'on', 'dog', 'training', 'puppy', 'training'],
    ['cat', 'and', 'kitten', 'training', 'and', 'behavior'],
    ['dog', '&', 'cat', 'provides', 'dog', 'training', 'in', 'eugene', 'oregon'],
    ['dog', 'and', 'cat', 'is', 'a', 'slang', 'term', 'used', 'by', 'police', 'officers', 'for', 'a',
     'male-female', 'relationship'],
    ['shop', 'for', 'your', 'show', 'dog', 'grooming', 'and', 'pet', 'supplies'],
]

FRECUENTES_MMDS = {
    frozenset(['dog']): 7, frozenset(['cat']): 6, frozenset(['and']): 5, frozenset(['a']): 3,
    frozenset(['training']): 3,
    frozenset(['dog', 'cat']): 5, frozenset(['dog', 'and']): 4, frozenset(['cat', 'and']): 4,
    frozenset(['dog', 'a']): 3, frozenset(['cat', 'a']): 3,
    frozenset(['dog', 'cat', 'and']): 3, frozenset(['dog', 'cat', 'a']): 3,
}


def canastas_divisores(n = 100):
    '''
    Función que construye las canastas del ejercicio 6.1.1 de MMDS: la canasta b contiene al ítem i si i divide a b

    inputs:
    --------
        n (int): Número de canastas e ítems

    outputs:
    --------
        list: Canastas como listas de enteros
    '''
    return [[i for i in range(1, n + 1) if b % i == 0] for b in range(1, n + 1)]


def canastas_aleatorias(n_canastas = 400, n_items = 30, semilla = 42):
    '''
    Función que genera canastas aleatorias con ítems de popularidad desigual y algunos ítems correlacionados

    inputs:
    --------
        n_canastas (int): Número de canastas
        n_items (int): Número de ítems distintos
        semilla (int): Semilla del generador

    outputs:
    --------
        list: Canastas como listas de textos
    '''
    rng = random.Random(semilla)
    canastas = []
    for _ in range(n_canastas):
        c = {f'i{j:02d}' for j in range(n_items) if rng.random() < 0.5 / (1 + j / 4)}
        if 'i00' in c and rng.random() < 0.7:
            c |= {'i05', 'i09'}
        canastas.append(sorted(c))
    return canastas


# ---------------------------------------------------------------- soporte y conteo

def test_soporte_absoluto():
    assert soporte_absoluto(3, 8) == 3
    assert soporte_absoluto(0.25, 8) == 2
    assert soporte_absoluto(0.3, 10) == 3          # 0.3 * 10 no debe redondear a 4
    assert soporte_absoluto(0.01, 50) == 1
    with pytest.raises(ValueError):
        soporte_absoluto(0, 10)
    with pytest.raises(ValueError):
        soporte_absoluto(1.5, 10)


def test_contar_items_ignora_repetidos_en_la_canasta():
    conteo = contar_items(CANASTAS_MMDS)
    assert conteo['dog'] == 7 and conteo['a'] == 3 and conteo['training'] == 3


# ---------------------------------------------------------------- A-Priori

def test_apriori_ejemplo_mmds():
    frecuentes, info = apriori(CANASTAS_MMDS, 3)
    assert frecuentes == FRECUENTES_MMDS
    assert info['frecuentes'] == {1: 5, 2: 5, 3: 2, 4: 0}


def test_apriori_k_max():
    frecuentes, _ = apriori(CANASTAS_MMDS, 3, k_max = 2)
    assert max(len(i) for i in frecuentes) == 2


def test_apriori_divisores_contra_formula():
    # El ítem i está en floor(100 / i) canastas y el par {i, j} en floor(100 / mcm(i, j))
    s = 5
    frecuentes, _ = apriori(canastas_divisores(), s, k_max = 2)
    esperados_1 = {frozenset([i]): 100 // i for i in range(1, 101) if 100 // i >= s}
    esperados_2 = {frozenset([i, j]): 100 // math.lcm(i, j) for i in range(1, 101) for j in range(i + 1, 101)
                   if 100 // math.lcm(i, j) >= s}
    assert {k: v for k, v in frecuentes.items() if len(k) == 1} == esperados_1
    assert {k: v for k, v in frecuentes.items() if len(k) == 2} == esperados_2
    assert max(next(iter(k)) for k in esperados_1) == 20      # respuesta del ejercicio: ítems 1 a 20


def test_apriori_sin_frecuentes():
    frecuentes, info = apriori([['a'], ['b'], ['c']], 2)
    assert frecuentes == {} and info['frecuentes'][1] == 0


# ---------------------------------------------------------------- PCY

@pytest.mark.parametrize('n_buckets', [1, 7, 101, 50_021])
def test_pcy_igual_a_apriori(n_buckets):
    canastas = canastas_aleatorias()
    esperado, _ = apriori(canastas, 25, k_max = 2)
    obtenido, info = pcy_pares(canastas, 25, n_buckets = n_buckets)
    assert obtenido == esperado
    assert info['pares_contados_pcy'] <= info['pares_contados_apriori']
    assert info['pares_candidatos_pcy'] <= info['pares_candidatos_apriori']


def test_pcy_ejemplo_mmds():
    obtenido, info = pcy_pares(CANASTAS_MMDS, 3, n_buckets = 11)
    assert obtenido == {k: v for k, v in FRECUENTES_MMDS.items() if len(k) <= 2}
    assert info['items_frecuentes'] == 5 and info['pares_frecuentes'] == 5


def test_pcy_bitmap_elimina_candidatos():
    # Con muchos buckets casi todos los buckets de pares raros quedan por debajo del umbral
    canastas = canastas_aleatorias(n_canastas = 600, n_items = 40)
    _, info = pcy_pares(canastas, 60, n_buckets = 50_021)
    assert info['pares_contados_pcy'] < info['pares_contados_apriori']
    assert info['bytes_bitmap'] == (50_021 + 7) // 8


# ---------------------------------------------------------------- SON

@pytest.mark.parametrize('n_fragmentos', [1, 2, 3, 7, 50])
def test_son_igual_a_apriori(n_fragmentos):
    canastas = canastas_aleatorias()
    tam = math.ceil(len(canastas) / n_fragmentos)
    fragmentos = [canastas[i:i + tam] for i in range(0, len(canastas), tam)]
    esperado, _ = apriori(canastas, 30)
    obtenido, info = son(fragmentos, 30)
    assert obtenido == esperado
    assert info['candidatos_totales'] >= len(esperado)


def test_son_fragmentos_desiguales_y_soporte_relativo():
    canastas = canastas_aleatorias(n_canastas = 333)
    fragmentos = [canastas[:10], canastas[10:200], canastas[200:]]
    esperado, _ = apriori(canastas, 0.08)
    obtenido, _ = son(fragmentos, 0.08)
    assert obtenido == esperado


def test_son_ejemplo_mmds():
    obtenido, _ = son([CANASTAS_MMDS[:3], CANASTAS_MMDS[3:]], 3)
    assert obtenido == FRECUENTES_MMDS


# ---------------------------------------------------------------- reglas

def test_reglas_ejemplos_mmds():
    reglas = reglas_asociacion(FRECUENTES_MMDS, len(CANASTAS_MMDS))
    regla = reglas[(reglas['antecedente'] == ('cat', 'dog')) & (reglas['consecuente'] == ('and',))].iloc[0]
    assert regla['confianza'] == pytest.approx(3 / 5)               # Ejemplo 6.2
    regla = reglas[(reglas['antecedente'] == ('dog',)) & (reglas['consecuente'] == ('cat',))].iloc[0]
    assert regla['interes'] == pytest.approx(5 / 7 - 6 / 8)        # Ejemplo 6.3
    assert regla['lift'] == pytest.approx((5 / 7) / (6 / 8))
    assert regla['soporte'] == pytest.approx(5 / 8)


def test_reglas_filtros_y_orden():
    reglas = reglas_asociacion(FRECUENTES_MMDS, len(CANASTAS_MMDS), confianza_min = 0.7, lift_min = 1.0)
    assert (reglas['confianza'] >= 0.7).all() and (reglas['lift'] >= 1.0).all()
    assert reglas['lift'].is_monotonic_decreasing
    # 12 itemsets: 5 pares dan 10 reglas y 2 triples dan 12; los filtros dejan menos
    assert len(reglas_asociacion(FRECUENTES_MMDS, 8)) == 22
    assert len(reglas) < 22


def test_reglas_exige_cerradura():
    with pytest.raises(KeyError):
        reglas_asociacion({frozenset(['a', 'b']): 3, frozenset(['a']): 4}, 10)


# ---------------------------------------------------------------- contra mlxtend

def test_contra_mlxtend():
    mlxtend = pytest.importorskip('mlxtend.frequent_patterns')
    canastas = canastas_aleatorias(n_canastas = 500)
    onehot = canastas_a_onehot(canastas)
    for soporte in [0.05, 0.1]:
        esperado_fp = itemsets_desde_mlxtend(mlxtend.fpgrowth(onehot, min_support = soporte, use_colnames = True), 500)
        esperado_ap = itemsets_desde_mlxtend(mlxtend.apriori(onehot, min_support = soporte, use_colnames = True), 500)
        obtenido, _ = apriori(canastas, soporte)
        assert obtenido == esperado_fp == esperado_ap
        fragmentos = [canastas[i:i + 120] for i in range(0, 500, 120)]
        assert son(fragmentos, soporte)[0] == esperado_fp
        assert pcy_pares(canastas, soporte)[0] == {k: v for k, v in esperado_fp.items() if len(k) <= 2}


def test_reglas_contra_mlxtend():
    mlxtend = pytest.importorskip('mlxtend.frequent_patterns')
    canastas = canastas_aleatorias(n_canastas = 500)
    tabla = mlxtend.fpgrowth(canastas_a_onehot(canastas), min_support = 0.08, use_colnames = True)
    ref = mlxtend.association_rules(tabla, metric = 'confidence', min_threshold = 0.0)
    ref = {(tuple(sorted(a)), tuple(sorted(c))): (s, conf, l)
           for a, c, s, conf, l in zip(ref['antecedents'], ref['consequents'], ref['support'], ref['confidence'], ref['lift'])}
    propias = reglas_asociacion(apriori(canastas, 0.08)[0], 500)
    assert len(propias) == len(ref)
    for a, c, s, conf, l in zip(propias['antecedente'], propias['consecuente'], propias['soporte'],
                                propias['confianza'], propias['lift']):
        assert ref[(a, c)] == pytest.approx((s, conf, l))
