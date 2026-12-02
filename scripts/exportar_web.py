#!/usr/bin/env python3
'''
Exporta a JSON ligeros los datos que usa la página web: la narrativa con scroll (pestaña 1), el dashboard
(pestaña 2) y la metodología (pestaña 3). No calcula nada nuevo: resume data/procesados/, resultados/ y
data/externos/. La única excepción son las listas diversificadas del recomendador, que el notebook 05 no
guarda: se reconstruyen con el mismo procedimiento y se verifican contra resultados/rec_diversidad.csv.

Uso (desde la raíz del repositorio, después de ejecutar los notebooks y scripts/preparar_externos.py):
    python scripts/exportar_web.py

Salidas en web/public/data/:
    nodos.json          una fila por nodo con precio (en columnas): ubicación para el mapa, jerarquía, atributos,
                        perfil horario, valores por mes, clase de gemelos y comunidades
    grafo.json          posiciones del grafo de similitud de los 414 representantes y sus aristas
    horaria.json        serie horaria: energía común y banda del PML y congestión por centro de control
    resumen.json        indicadores por mes y centro de control, mapa de calor de la energía y congestión con signo
    co_congestion.json  comunidades de co-congestión, reglas más fuertes en lenguaje llano, tabla de reglas (100 por centro de control) y corredores de octubre
    recomendacion.json  listas por perfil (normal y diversificada), métricas y vecinos de precio por representante
    infraestructura.json centrales y proyectos de la CFE con su centro de control, y totales por tecnología
    metodologia.json    tablas pequeñas de resultados/ para la pestaña 3 y la tabla de trazabilidad
    estados.geojson, lineas.geojson   copias de data/externos/
    meta.json           fuentes, fecha de generación y conteos generales
'''
import json
import os
import shutil
import sys
from datetime import datetime

import networkx as nx
import numpy as np
import pandas as pd

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.append(os.path.join(RAIZ, 'src'))
import algoritmos_similitud as al  # noqa: E402
import utils_energia as ue  # noqa: E402

SALIDA = os.path.join(RAIZ, 'web', 'public', 'data')
EXTERNOS = os.path.join(RAIZ, 'data', 'externos')
MESES = [8, 9, 10]
CCR_SIN = [c for c in ue.CCR_ORDEN if c not in ('BAJA CALIFORNIA', 'BAJA CALIFORNIA SUR')]
UMBRAL = ue.UMBRAL_CONGESTION
SEMILLA = ue.SEMILLA
K_GRAFO = 10                # igual que en los notebooks 03 y 05
K_LISTA = 10
HORAS_BATERIA = 4
RADIO_SEPARACION = 0.035    # grados: separación de los nodos que comparten centroide municipal
PERFILES = ['bateria_4h', 'solar', 'eolica_nocturna', 'carga_industrial_plana']


def redondear(x, d = 2):
    '''
    Función que redondea un número y convierte los faltantes en None para JSON

    inputs:
    --------
        x (float): Valor
        d (int): Decimales

    outputs:
    --------
        float | None: Valor redondeado
    '''
    if x is None or (isinstance(x, float) and np.isnan(x)) or pd.isna(x):
        return None
    return round(float(x), d)


def guardar_json(objeto, nombre):
    '''
    Función que guarda un objeto como JSON compacto en web/public/data/

    inputs:
    --------
        objeto (dict | list): Contenido
        nombre (str): Nombre del archivo

    outputs:
    --------
        float: Tamaño en KB
    '''
    ruta = os.path.join(SALIDA, nombre)
    with open(ruta, 'w', encoding = 'utf-8') as f:
        json.dump(objeto, f, ensure_ascii = False, separators = (',', ':'), allow_nan = False)
    return os.path.getsize(ruta) / 1e3


def registros(df, decimales = 4):
    '''
    Función que convierte una tabla en lista de diccionarios con números redondeados

    inputs:
    --------
        df (pandas.DataFrame): Tabla
        decimales (int): Decimales de las columnas numéricas

    outputs:
    --------
        list: Un diccionario por fila
    '''
    df = df.copy()
    for c in df.columns:
        if pd.api.types.is_float_dtype(df[c]):
            df[c] = df[c].round(decimales)
    df = df.astype(object).where(df.notna(), None)
    return df.to_dict(orient = 'records')


def separar_encimados(atributos):
    '''
    Función que reparte en espiral los nodos que comparten centroide municipal, para que no se encimen en el mapa

    inputs:
    --------
        atributos (pandas.DataFrame): Nodos con lat, lon y nodo

    outputs:
    --------
        pandas.DataFrame: lat_mapa y lon_mapa por nodo (la posición real sigue en lat y lon)
    '''
    angulo_aureo = np.pi * (3 - np.sqrt(5))
    filas = []
    for (lat, lon), g in atributos.dropna(subset = ['lat']).groupby(['lat', 'lon']):
        for i, nodo in enumerate(sorted(g['nodo'])):
            r = 0 if len(g) == 1 else RADIO_SEPARACION * np.sqrt(i + 0.5)
            filas.append((nodo, lat + r * np.sin(i * angulo_aureo), lon + r * np.cos(i * angulo_aureo) / np.cos(np.radians(lat))))
    return pd.DataFrame(filas, columns = ['nodo', 'lat_mapa', 'lon_mapa']).set_index('nodo')


def spread_diario(P):
    '''
    Función que calcula el spread diario medio de cada nodo (4 horas más caras menos 4 más baratas)

    inputs:
    --------
        P (pandas.DataFrame): PML hora × nodo con días completos

    outputs:
    --------
        pandas.Series: Spread medio por nodo en $/MWh
    '''
    dias = np.sort(P.to_numpy().reshape(-1, 24, P.shape[1]), axis = 1)
    return pd.Series((dias[:, -HORAS_BATERIA:, :].mean(axis = 1) - dias[:, :HORAS_BATERIA, :].mean(axis = 1)).mean(axis = 0), index = P.columns)


# ---------------------------------------------------------------- datos base
def cargar():
    '''
    Función que lee los archivos del contrato de datos y de resultados que se exportan

    outputs:
    --------
        dict: Tablas y matrices
    '''
    d = {'atributos': ue.leer_atributos(), 'clases': ue.leer_clases(),
         'pml': ue.leer_matriz('pml').astype('float64'), 'nodal': ue.leer_matriz('nodal').astype('float64'),
         'congestion': ue.leer_matriz('congestion').astype('float64')}
    leer = lambda n, **kw: pd.read_csv(os.path.join(ue.RUTA_RESULTADOS, f'{n}.csv'), **kw)
    for n in ['sim_nodos', 'sim_aristas', 'cong_items', 'cong_reglas', 'cong_comunidades', 'cong_corredores_octubre',
              'cong_reglas_signos_mezclados', 'rec_ranking', 'rec_metricas', 'rec_diversidad', 'res_trazabilidad',
              'prep_congestion_signo', 'prep_congestion_signo_hora']:
        d[n] = leer(n)
    d['centrales'] = pd.read_csv(os.path.join(EXTERNOS, 'centrales.csv'), dtype = {'cve_ent': str, 'cvegeo': str})
    d['proyectos'] = pd.read_csv(os.path.join(EXTERNOS, 'proyectos_cfe.csv'))
    return d


# ---------------------------------------------------------------- nodos
def exportar_nodos(d):
    '''
    Función que arma la tabla de nodos de la página: una fila por nodo con precio

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Tabla en formato de columnas (nombres de columna y una lista por nodo), para pesar menos
    '''
    a = d['atributos'].copy()
    a = a.join(separar_encimados(a), on = 'nodo')
    mes = d['pml'].index.month
    por_mes = {}
    for m in MESES:
        sel = mes == m
        C = d['congestion'][sel]
        por_mes[m] = pd.DataFrame({'pml': d['pml'][sel].mean(), 'pos': (C >= UMBRAL).mean(), 'neg': (C <= -UMBRAL).mean(),
                                   'spread': spread_diario(d['pml'][sel])})
    sim = d['sim_nodos'].set_index('nodo')
    items = d['cong_items'].set_index('item')
    perfiles = [f'perfil_h{h:02d}' for h in range(1, 25)]
    filas = []
    for _, r in a.iterrows():
        n = r['nodo']
        clase = r['clase'] if pd.notna(r['clase']) else None
        com_pos = items['comunidad_cong'].get(f'{clase}+') if clase else None
        com_neg = items['comunidad_cong'].get(f'{clase}-') if clase else None
        filas.append({
            'nodo': n, 'nombre': r['nombre'], 'ccr': r['ccr'], 'region': r['region_transmision'], 'zona': r['zona_carga'],
            'entidad': r['entidad'], 'municipio': r['municipio'], 'kv': redondear(r['tension_kv'], 1),
            'interconexion': bool(r['no_aplica']), 'lat': redondear(r['lat'], 4), 'lon': redondear(r['lon'], 4),
            'lat_mapa': redondear(r['lat_mapa'], 3), 'lon_mapa': redondear(r['lon_mapa'], 3),
            'pml': redondear(r['pml_medio'], 1), 'nodal': redondear(r['nodal_media'], 1), 'spread': redondear(r['spread_medio'], 1),
            'cong': redondear(r['frecuencia_congestion'], 4), 'cong_pos': redondear(r['frecuencia_congestion_pos'], 4),
            'cong_neg': redondear(r['frecuencia_congestion_neg'], 4),
            'perfil': [redondear(r[p], 1) for p in perfiles],
            'mes': [([redondear(v, 3 if k in ('pos', 'neg') else 1) for k, v in por_mes[m].loc[n].items()]
                     if n in por_mes[m].index else None) for m in MESES],
            'clase': clase, 'representante': r['representante'] if pd.notna(r['representante']) else None,
            'es_representante': bool(r['es_representante']) if pd.notna(r['es_representante']) else False,
            'comunidad_sim': int(sim.loc[n, 'comunidad_sim']) if n in sim.index else None,
            'pagerank_sim': redondear(sim.loc[n, 'pagerank_sim'], 6) if n in sim.index else None,
            'comunidad_cong_pos': None if com_pos is None or pd.isna(com_pos) else int(com_pos),
            'comunidad_cong_neg': None if com_neg is None or pd.isna(com_neg) else int(com_neg)})
    columnas = list(filas[0])
    return {'columnas': columnas, 'filas': [[f[c] for c in columnas] for f in filas],
            'mes_columnas': ['pml', 'cong_pos', 'cong_neg', 'spread'], 'meses': MESES,
            'nota': 'Una fila por nodo con precio. lat y lon son el centroide de su municipio; lat_mapa y lon_mapa los separan '
                    'en espiral para dibujarlos sin encimarse. perfil: componente nodal media por hora del día (1 a 24). '
                    'mes: [pml medio, fracción C ≥ 10, fracción C ≤ −10, spread diario] de agosto, septiembre y octubre.'}


def exportar_grafo(d):
    '''
    Función que calcula una sola vez la posición de cada representante en el dibujo del grafo de similitud

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Vértices con posición en [0, 1] y comunidad, y aristas con su correlación
    '''
    ar = d['sim_aristas']
    G = nx.Graph()
    G.add_weighted_edges_from(ar[['origen', 'destino', 'peso']].itertuples(index = False))
    pos = nx.spring_layout(G, weight = 'weight', seed = SEMILLA, iterations = 300)
    xy = np.array(list(pos.values()))
    minimo, rango = xy.min(axis = 0), np.ptp(xy, axis = 0)
    sim = d['sim_nodos'].set_index('nodo')
    tam = d['clases'].groupby('representante').size()
    vertices = [{'nodo': n, 'x': redondear((p[0] - minimo[0]) / rango[0], 4), 'y': redondear((p[1] - minimo[1]) / rango[1], 4),
                 'comunidad': int(sim.loc[n, 'comunidad_sim']), 'pagerank': redondear(sim.loc[n, 'pagerank_sim'], 6),
                 'gemelos': int(tam[n]) - 1} for n, p in pos.items()]
    aristas = [[o, t, redondear(w, 3)] for o, t, w in ar[['origen', 'destino', 'peso']].itertuples(index = False)]
    return {'vertices': vertices, 'aristas': aristas}


# ---------------------------------------------------------------- series y resúmenes
def exportar_horaria(d):
    '''
    Función que arma la serie horaria del periodo: energía común, banda del PML y fracción de nodos congestionados

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Tiempos y, para el SIN y cada centro de control, p5, mediana, p95 y fracción congestionada
    '''
    P, C = d['pml'], d['congestion']
    energia = (P - d['nodal']).median(axis = 1)
    ccr = d['atributos'].set_index('nodo').loc[P.columns, 'ccr']
    grupos = {'SIN': np.ones(len(ccr), dtype = bool), **{c: (ccr == c).to_numpy() for c in CCR_SIN}}
    series = {}
    for nombre, sel in grupos.items():
        q = np.percentile(P.to_numpy()[:, sel], [5, 50, 95], axis = 1)
        series[nombre] = {'p5': [redondear(v, 1) for v in q[0]], 'p50': [redondear(v, 1) for v in q[1]],
                          'p95': [redondear(v, 1) for v in q[2]],
                          'congestionados': [redondear(v, 3) for v in (C.to_numpy()[:, sel] >= UMBRAL).mean(axis = 1)],
                          'congestionados_neg': [redondear(v, 3) for v in (C.to_numpy()[:, sel] <= -UMBRAL).mean(axis = 1)]}
    return {'tiempo': [t.strftime('%Y-%m-%dT%H:00') for t in P.index], 'energia': [redondear(v, 1) for v in energia],
            'series': series, 'nota': 'tiempo = fecha + hora del CENACE − 1; la hora 1 va de 00:00 a 01:00'}


def exportar_resumen(d):
    '''
    Función que calcula los indicadores del dashboard por periodo y centro de control, y el mapa de calor de la energía

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Indicadores, mapa de calor por día de la semana y hora, y congestión con signo
    '''
    P, C = d['pml'], d['congestion']
    energia = (P - d['nodal']).median(axis = 1)
    mes = P.index.month
    ccr = d['atributos'].set_index('nodo').loc[P.columns, 'ccr']
    capacidad = d['centrales_ccr'].loc[d['centrales_ccr']['fase'] == 'En operación'].groupby('ccr')['cap_mw'].sum()
    indicadores = []
    for periodo, sel_t in [('todos', np.ones(len(P), dtype = bool)), *[(str(m), mes == m) for m in MESES]]:
        for grupo in ['SIN', *CCR_SIN]:
            sel_n = np.ones(len(ccr), dtype = bool) if grupo == 'SIN' else (ccr == grupo).to_numpy()
            p = P.to_numpy()[np.ix_(sel_t, sel_n)]
            c = C.to_numpy()[np.ix_(sel_t, sel_n)]
            indicadores.append({'periodo': periodo, 'grupo': grupo, 'nodos': int(sel_n.sum()), 'pml_medio': redondear(p.mean()),
                                'pml_mediana': redondear(np.median(p)), 'pml_max': redondear(p.max()), 'pml_min': redondear(p.min()),
                                'precios_negativos': int((p < 0).sum()), 'pct_congestion': redondear(100 * (np.abs(c) >= UMBRAL).mean(), 1),
                                'pct_congestion_pos': redondear(100 * (c >= UMBRAL).mean(), 1),
                                'pct_congestion_neg': redondear(100 * (c <= -UMBRAL).mean(), 1),
                                'spread_medio': redondear(spread_diario(P.loc[sel_t, P.columns[sel_n]]).mean()),
                                'mw_operacion': redondear(capacidad.reindex(CCR_SIN).sum() if grupo == 'SIN' else capacidad.get(grupo, 0), 0)})
    calor = {}
    dias = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
    for periodo, sel_t in [('todos', np.ones(len(P), dtype = bool)), *[(str(m), mes == m) for m in MESES]]:
        e = energia[sel_t]
        t = e.index
        m = e.groupby([t.dayofweek, t.hour + 1]).median().unstack()
        calor[periodo] = [[redondear(v, 1) for v in m.loc[k]] for k in range(7)]
    signo_hora = d['prep_congestion_signo_hora']
    return {'indicadores': indicadores,
            'energia_dia_hora': {'dias': dias, 'horas': list(range(1, 25)), 'mediana': calor},
            'congestion_signo': registros(d['prep_congestion_signo'].rename(columns = {'Unnamed: 0': 'ccr'}), 1),
            'congestion_signo_hora': registros(signo_hora, 1)}


# ---------------------------------------------------------------- co-congestión
def etiqueta_item(item, reps):
    '''
    Función que traduce un ítem cNNN± a un texto legible con la zona de carga y el centro de control de su representante

    inputs:
    --------
        item (str): Ítem, por ejemplo 'c012+'
        reps (pandas.DataFrame): Atributos de los representantes indexados por clase

    outputs:
    --------
        dict: Ítem, zona, región, centro de control y sentido del precio
    '''
    r = reps.loc[item[:-1]]
    return {'item': item, 'zona': r['zona_carga'], 'region': r['region_transmision'], 'ccr': r['ccr'],
            'sentido': 'sube' if item[-1] == '+' else 'baja'}


def exportar_co_congestion(d):
    '''
    Función que exporta las comunidades de co-congestión, las reglas más fuertes entre zonas distintas y los corredores de octubre

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Comunidades, reglas y corredores
    '''
    a = d['atributos']
    reps = a[a['es_representante'].fillna(False).astype(bool)].set_index('clase')
    reglas = d['cong_reglas']
    simples = reglas[~reglas['antecedente'].str.contains(',') & ~reglas['consecuente'].str.contains(',')].copy()
    simples['zona_a'] = simples['antecedente'].map(lambda i: reps.loc[i[:-1], 'zona_carga'])
    simples['zona_c'] = simples['consecuente'].map(lambda i: reps.loc[i[:-1], 'zona_carga'])
    simples = simples[(simples['zona_a'] != simples['zona_c']) & (simples['confianza'] >= 0.8)]
    simples['par'] = [tuple(sorted(p)) for p in zip(simples['antecedente'], simples['consecuente'])]
    simples = simples.sort_values(['lift', 'confianza'], ascending = False).drop_duplicates('par').head(40)
    fuertes = [{'si': etiqueta_item(r.antecedente, reps), 'entonces': etiqueta_item(r.consecuente, reps),
                'soporte': redondear(r.soporte, 4), 'confianza': redondear(r.confianza, 3), 'lift': redondear(r.lift, 1),
                'de_cada_10': int(round(10 * r.confianza))} for r in simples.itertuples()]
    # Tabla de reglas para el dashboard: con confianza de al menos 0.7 y que unen zonas distintas, las 100 de mayor lift de cada
    # centro de control (así el filtro por región nunca queda vacío), con cada ítem traducido
    partes = lambda s: [etiqueta_item(i.strip(), reps) for i in s.split(',')]
    zonas = lambda s: {reps.loc[i.strip()[:-1], 'zona_carga'] for i in s.split(',')}
    tabla = reglas[reglas['confianza'] >= 0.7].copy()
    tabla = tabla[[len(zonas(a) | zonas(c)) > 1 for a, c in zip(tabla['antecedente'], tabla['consecuente'])]]
    tabla = tabla.sort_values(['lift', 'confianza'], ascending = False)
    # Una sola regla por conjunto de (zona, sentido): las demás son la misma combinación reordenada o con clases gemelas
    llave = lambda s: (reps.loc[s.strip()[:-1], 'zona_carga'], s.strip()[-1])
    tabla['conjunto'] = [frozenset(llave(i) for i in (a + ',' + c).split(',')) for a, c in zip(tabla['antecedente'], tabla['consecuente'])]
    tabla = tabla.sort_values(['confianza', 'lift'], ascending = False).drop_duplicates('conjunto').sort_values(['lift', 'confianza'], ascending = False)
    ccr_regla = [{reps.loc[i.strip()[:-1], 'ccr'] for i in (a + ',' + c).split(',')} for a, c in zip(tabla['antecedente'], tabla['consecuente'])]
    elegidas = set()
    for ccr in CCR_SIN:
        elegidas |= set(tabla.index[[ccr in s for s in ccr_regla]][:100])
    tabla = tabla.loc[sorted(elegidas, key = tabla.index.get_loc)]
    reglas_tabla = [{'si': partes(r.antecedente), 'entonces': partes(r.consecuente), 'soporte': redondear(r.soporte, 4),
                     'confianza': redondear(r.confianza, 3), 'lift': redondear(r.lift, 1)} for r in tabla.itertuples()]
    return {'comunidades': registros(d['cong_comunidades'], 3), 'items': registros(d['cong_items'], 6), 'reglas_tabla': reglas_tabla,
            'horas_reglas': int(pd.read_csv(os.path.join(ue.RUTA_RESULTADOS, 'cong_pcy.csv'), index_col = 0).iloc[0, 0]),
            'reglas_fuertes': fuertes, 'reglas_signos_mezclados': registros(d['cong_reglas_signos_mezclados'], 3),
            'corredores_octubre': registros(d['cong_corredores_octubre'].head(30), 3)}


# ---------------------------------------------------------------- recomendación
def comunidades_septiembre(d, reps):
    '''
    Función que reconstruye las comunidades del grafo de septiembre del notebook 05 (Sección 3), que no se guardaron

    inputs:
    --------
        d (dict): Datos de cargar()
        reps (list): Claves de los representantes en el orden de clases_gemelos.csv

    outputs:
    --------
        pandas.Series: Comunidad de septiembre de cada representante
    '''
    N = d['nodal'][reps]
    Z = al.estandarizar(N[N.index.month == 9])
    A = al.grafo_knn(Z @ Z.T / Z.shape[1], K_GRAFO)
    comunidades = nx.community.louvain_communities(nx.from_scipy_sparse_array(A), weight = 'weight', seed = SEMILLA)
    etiqueta = np.empty(len(reps), dtype = int)
    for k, c in enumerate(comunidades):
        etiqueta[list(c)] = k
    return pd.Series(etiqueta, index = reps)


def exportar_recomendacion(d):
    '''
    Función que exporta las listas del recomendador por perfil, en versión normal y diversificada, y los vecinos de precio

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Listas por perfil, métricas y vecinos por representante
    '''
    clases = d['clases']
    reps = clases.loc[clases['es_representante'], 'nodo'].tolist()
    comunidad = comunidades_septiembre(d, reps)
    a = d['atributos'].set_index('nodo')
    ranking = d['rec_ranking']
    referencia = d['rec_diversidad'].set_index(['perfil', 'modelo'])
    listas = {}
    for perfil in PERFILES:
        r = ranking[ranking['perfil'] == perfil].sort_values('rank').set_index('nodo')
        orden = list(r.index)
        diversa, usados = [], set()
        for n in orden:
            if comunidad[n] not in usados:
                diversa.append(n)
                usados.add(comunidad[n])
            if len(diversa) == K_LISTA:
                break
        real_top = set(r['utilidad_real'].sort_values(ascending = False).index[:K_LISTA])
        esperado = referencia.loc[(perfil, 'k-NN diversificado')]
        assert comunidad[diversa].nunique() == esperado['comunidades en la lista'], perfil
        assert abs(r.loc[diversa, 'utilidad_real'].mean() - esperado['utilidad real media de la lista']) < 0.01, perfil
        sin_inter = [n for n in orden if not a.loc[n, 'no_aplica']][:K_LISTA]
        ficha = lambda n: {'nodo': n, 'nombre': a.loc[n, 'nombre'], 'ccr': a.loc[n, 'ccr'], 'zona': a.loc[n, 'zona_carga'],
                           'municipio': a.loc[n, 'municipio'], 'entidad': a.loc[n, 'entidad'],
                           'interconexion': bool(a.loc[n, 'no_aplica']), 'predicha': redondear(r.loc[n, 'utilidad_predicha']),
                           'real_octubre': redondear(r.loc[n, 'utilidad_real']), 'en_top10_real': n in real_top,
                           'comunidad_septiembre': int(comunidad[n])}
        listas[perfil] = {'normal': [ficha(n) for n in orden[:K_LISTA]], 'diversificada': [ficha(n) for n in diversa],
                          'sin_interconexiones': [ficha(n) for n in sin_inter],
                          'aciertos_top10': int(sum(n in real_top for n in orden[:K_LISTA])),
                          'mejor_real': ficha(r['utilidad_real'].idxmax())}
    aristas = d['sim_aristas']
    dobles = pd.concat([aristas, aristas.rename(columns = {'origen': 'destino', 'destino': 'origen'})])
    vecinos = {n: [[v, redondear(p, 3)] for v, p in g.nlargest(K_LISTA, 'peso')[['destino', 'peso']].itertuples(index = False)]
               for n, g in dobles.groupby('origen')}
    return {'perfiles': PERFILES, 'listas': listas, 'metricas': registros(d['rec_metricas'], 4),
            'diversidad': registros(d['rec_diversidad'], 4), 'vecinos': vecinos,
            'nota': 'Utilidad en $/MWh: spread diario para la batería, precio capturado para la solar y la eólica, '
                    'menos el precio pagado para la carga. Listas entrenadas con agosto y septiembre y evaluadas con octubre.'}


# ---------------------------------------------------------------- infraestructura
def asignar_ccr(puntos, atributos):
    '''
    Función que asigna a cada central o proyecto el centro de control del nodo con precio más cercano;
    las de Baja California y Baja California Sur quedan en su propio sistema

    inputs:
    --------
        puntos (pandas.DataFrame): Tabla con lat, lon y, si existe, cve_ent
        atributos (pandas.DataFrame): Nodos con lat, lon y ccr

    outputs:
    --------
        pandas.DataFrame: La misma tabla con ccr y sistema
    '''
    nodos = atributos.dropna(subset = ['lat'])
    nodos = nodos[nodos['ccr'].isin(CCR_SIN)]
    lat1, lon1 = np.radians(puntos['lat'].to_numpy())[:, None], np.radians(puntos['lon'].to_numpy())[:, None]
    lat2, lon2 = np.radians(nodos['lat'].to_numpy())[None, :], np.radians(nodos['lon'].to_numpy())[None, :]
    h = np.sin((lat2 - lat1) / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2
    distancia = 2 * 6371 * np.arcsin(np.sqrt(h))
    puntos = puntos.copy()
    puntos['ccr'] = nodos['ccr'].to_numpy()[distancia.argmin(axis = 1)]
    puntos['km_al_nodo'] = distancia.min(axis = 1).round(1)
    puntos['sistema'] = 'SIN'
    if 'cve_ent' in puntos:
        for clave, sistema in [('02', 'BAJA CALIFORNIA'), ('03', 'BAJA CALIFORNIA SUR')]:
            puntos.loc[puntos['cve_ent'] == clave, ['ccr', 'sistema']] = sistema
    else:
        puntos.loc[puntos['ubicacion'].isin(['Baja California', 'Baja California Sur']), ['ccr', 'sistema']] = \
            puntos.loc[puntos['ubicacion'].isin(['Baja California', 'Baja California Sur']), 'ubicacion'].str.upper()
    return puntos


def exportar_infraestructura(d):
    '''
    Función que exporta las centrales y los proyectos de la CFE como puntos, con totales por tecnología y centro de control

    inputs:
    --------
        d (dict): Datos de cargar()

    outputs:
    --------
        dict: Centrales, proyectos y totales
    '''
    c = d['centrales_ccr']
    p = asignar_ccr(d['proyectos'], d['atributos'])
    centrales = [[r.id, r.central, r.tecnologia, r.fase, redondear(r.cap_mw, 1), redondear(r.lat, 4), redondear(r.lon, 4), r.ccr, r.sistema]
                 for r in c.itertuples()]
    totales = (c.groupby(['fase', 'ccr', 'tecnologia'])['cap_mw'].sum().round(1).reset_index())
    return {'columnas_centrales': ['id', 'central', 'tecnologia', 'fase', 'mw', 'lat', 'lon', 'ccr', 'sistema'],
            'centrales': centrales, 'totales': registros(totales, 1),
            'proyectos_cfe': registros(p[['proyecto', 'tecnologia', 'cap_mw', 'empresa', 'modalidad', 'entrada_operacion', 'ubicacion',
                                          'lat', 'lon', 'ccr', 'sistema', 'origen']], 4),
            'nota': 'Centrales de PLANEAS (febrero de 2024) y proyectos de la CFE, fuentes secundarias. El centro de control '
                    'se asigna por el nodo con precio más cercano; las de Baja California quedan fuera del SIN.'}


# ---------------------------------------------------------------- metodología
def exportar_metodologia():
    '''
    Función que reúne las tablas pequeñas de resultados/ que usa la pestaña de metodología

    outputs:
    --------
        dict: Una lista de registros por tabla
    '''
    tablas = ['prep_sensibilidad_gemelos', 'prep_sensibilidad_canastas', 'prep_canastas_por_mes', 'prep_formatos',
              'sim_lsh_configuraciones', 'sim_extrapolacion', 'sim_comunidades_metodos', 'sim_estabilidad_meses',
              'sim_correlacion_distancia', 'cong_pcy', 'cong_son', 'cong_fpgrowth_soportes', 'cong_spark', 'cong_meses',
              'cong_canastas_mes', 'cong_efecto_sistemicas', 'rec_metricas', 'rec_sensibilidad_k', 'rec_persistencia',
              'rec_diversidad', 'res_trazabilidad']
    salida = {}
    for t in tablas:
        df = pd.read_csv(os.path.join(ue.RUTA_RESULTADOS, f'{t}.csv'))
        salida[t] = registros(df.rename(columns = {'Unnamed: 0': 'concepto'}), 4)
    return salida


if __name__ == '__main__':
    os.makedirs(SALIDA, exist_ok = True)
    d = cargar()
    d['centrales_ccr'] = asignar_ccr(d['centrales'], d['atributos'])
    tamanos = {
        'nodos.json': guardar_json(exportar_nodos(d), 'nodos.json'),
        'grafo.json': guardar_json(exportar_grafo(d), 'grafo.json'),
        'horaria.json': guardar_json(exportar_horaria(d), 'horaria.json'),
        'resumen.json': guardar_json(exportar_resumen(d), 'resumen.json'),
        'co_congestion.json': guardar_json(exportar_co_congestion(d), 'co_congestion.json'),
        'recomendacion.json': guardar_json(exportar_recomendacion(d), 'recomendacion.json'),
        'infraestructura.json': guardar_json(exportar_infraestructura(d), 'infraestructura.json'),
        'metodologia.json': guardar_json(exportar_metodologia(), 'metodologia.json'),
    }
    for capa in ['estados.geojson', 'lineas.geojson']:
        shutil.copy(os.path.join(EXTERNOS, capa), os.path.join(SALIDA, capa))
        tamanos[capa] = os.path.getsize(os.path.join(SALIDA, capa)) / 1e3
    meta = {'generado': datetime.now().strftime('%Y-%m-%d %H:%M'), 'periodo': 'agosto a octubre de 2026', 'horas': len(d['pml']),
            'nodos_con_precio': len(d['atributos']), 'nodos_completos': d['pml'].shape[1],
            'clases_gemelos': int(d['clases']['clase'].nunique()), 'observaciones': 5426784, 'umbral_congestion': UMBRAL,
            'colores_ccr': ue.COLORES_CCR, 'archivos_kb': {k: round(v, 1) for k, v in tamanos.items()},
            'fuentes': ['CENACE: precios marginales locales del MDA y catálogo de NodosP',
                        'INEGI: marco geoestadístico 2020 (centroides municipales y contorno de los estados)',
                        'github.com/IvanMGro/sistema-electrico-nacional-mx: centrales (PLANEAS, 2024), líneas (2024) y proyectos de la CFE',
                        'github.com/IvanMGro/CENACE: contorno de los estados']}
    guardar_json(meta, 'meta.json')
    for k, v in tamanos.items():
        print(f'{k:24s} {v:8.1f} KB')
    print(f'{"total":24s} {sum(tamanos.values()):8.1f} KB')
