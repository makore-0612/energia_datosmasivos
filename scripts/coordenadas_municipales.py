#!/usr/bin/env python3
'''
Asigna a cada NodoP del catálogo del CENACE las coordenadas del centroide de su municipio.

Fuente de la geometría: Marco Geoestadístico INEGI/CONABIO 2020, en la copia GeoJSON de
github.com/PhantomInsights/mexico-geojson (carpeta 2020/states, CRS84: longitud, latitud).
Se une por clave INEGI de entidad (2 dígitos) y municipio (3 dígitos), que el catálogo ya trae.

Uso:
    git clone --depth 1 --filter=blob:none --sparse https://github.com/PhantomInsights/mexico-geojson.git
    (cd mexico-geojson && git sparse-checkout set 2020)
    python scripts/coordenadas_municipales.py --geojson mexico-geojson/2020/states \
        --catalogo "data/nodos/Catálogo NodosP Sistema Eléctrico Nacional (v2026-10-23) (1).xlsx" \
        --salida data/procesados

Salidas:
    municipios_centroides.csv   un renglón por municipio (2,469), útil también para unir CONAPO/INEGI
    nodos_coordenadas.csv       un renglón por NodoP, con lat/lon del centroide de su municipio
'''
import argparse
import glob
import json
import os
import unicodedata

import pandas as pd
from shapely.geometry import shape


def centroides_municipales(carpeta):
    '''
    Función que calcula el centroide de cada municipio a partir de los GeoJSON estatales

    inputs:
    --------
        carpeta (str): Carpeta con un GeoJSON por estado (2020/states)

    outputs:
    --------
        pandas.DataFrame: Una fila por municipio con cvegeo, claves, nombres, lat, lon y método
    '''
    filas = []
    for ruta in sorted(glob.glob(os.path.join(carpeta, '*.json'))):
        with open(ruta, encoding = 'utf-8') as f:
            datos = json.load(f)
        for rasgo in datos['features']:
            p = rasgo['properties']
            geom = shape(rasgo['geometry'])
            punto, metodo = geom.centroid, 'centroide'
            # En municipios con forma cóncava o con islas, el centroide puede caer fuera del polígono
            if not geom.contains(punto):
                punto, metodo = geom.representative_point(), 'punto_interior'
            filas.append({'cvegeo': p['CVEGEO'], 'cve_ent': p['CVE_ENT'], 'cve_mun': p['CVE_MUN'],
                          'entidad_inegi': p['NOM_ENT'], 'municipio_inegi': p['NOM_MUN'],
                          'lat': round(punto.y, 5), 'lon': round(punto.x, 5), 'metodo': metodo})
    return pd.DataFrame(filas)


def leer_catalogo(ruta):
    '''
    Función que lee el catálogo de NodosP (dos filas de encabezado) con nombres de columna cortos

    inputs:
    --------
        ruta (str): Ruta al archivo xlsx del catálogo

    outputs:
    --------
        pandas.DataFrame: Una fila por NodoP con clave, jerarquía y claves INEGI como texto
    '''
    cat = pd.read_excel(ruta, header = 1, dtype = str)
    cat.columns = [c.strip() for c in cat.columns]
    nombres = {'SISTEMA': 'sistema', 'CENTRO DE CONTROL REGIONAL': 'ccr', 'ZONA DE CARGA': 'zona_carga',
               'CLAVE': 'clave', 'NOMBRE': 'nombre', 'NIVEL DE TENSIÓN (kV)': 'tension_kv',
               'CLAVE DE ENTIDAD FEDERATIVA (INEGI)': 'clave_entidad', 'ENTIDAD FEDERATIVA (INEGI)': 'entidad',
               'CLAVE DE MUNICIPIO (INEGI)': 'clave_municipio', 'MUNICIPIO (INEGI)': 'municipio',
               'REGION DE TRANSMISION': 'region_transmision'}
    cat = cat.rename(columns = nombres)[list(nombres.values())]
    return cat.dropna(subset = ['clave'])


def asignar_coordenadas(cat, mun):
    '''
    Función que une cada NodoP con el centroide de su municipio por clave INEGI

    inputs:
    --------
        cat (pandas.DataFrame): Catálogo de NodosP de leer_catalogo
        mun (pandas.DataFrame): Centroides de centroides_municipales

    outputs:
    --------
        pandas.DataFrame: Catálogo con cvegeo, lat, lon, método, precisión y nodos por municipio
    '''
    def clave(x, ancho):
        x = str(x).strip()
        return x.split('.')[0].zfill(ancho) if x.replace('.', '').isdigit() else None

    cat = cat.copy()
    cat['cvegeo'] = [None if (e is None or m is None) else e + m
                     for e, m in zip(cat.clave_entidad.map(lambda x: clave(x, 2)),
                                     cat.clave_municipio.map(lambda x: clave(x, 3)))]
    out = cat.merge(mun[['cvegeo', 'municipio_inegi', 'lat', 'lon', 'metodo']], on = 'cvegeo', how = 'left')
    out['precision'] = out.lat.notna().map({True: 'centroide_municipal', False: 'sin_coordenadas'})
    out['nodos_en_municipio'] = out.groupby('cvegeo').clave.transform('size').astype('Int64')
    # Bandera de control: el nombre de municipio del catálogo coincide con el de INEGI para la misma clave.
    # Si no coincide, manda la clave (el nombre del catálogo trae errores, p. ej. 4 nodos de Valle de Santiago)
    norm = lambda s: unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().upper().strip()
    out['municipio_coincide'] = [None if pd.isna(i) else norm(c) == norm(i)
                                 for c, i in zip(out.municipio, out.municipio_inegi)]
    return out


def main():
    '''
    Función principal: lee argumentos, calcula centroides, los une al catálogo y guarda los CSV

    inputs:
    --------
        None (argumentos de línea de comandos)

    outputs:
    --------
        None
    '''
    ap = argparse.ArgumentParser()
    ap.add_argument('--geojson', required = True)
    ap.add_argument('--catalogo', required = True)
    ap.add_argument('--salida', default = 'data/procesados')
    a = ap.parse_args()
    os.makedirs(a.salida, exist_ok = True)

    mun = centroides_municipales(a.geojson)
    nodos = asignar_coordenadas(leer_catalogo(a.catalogo), mun)
    mun.to_csv(os.path.join(a.salida, 'municipios_centroides.csv'), index = False, encoding = 'utf-8')
    nodos.to_csv(os.path.join(a.salida, 'nodos_coordenadas.csv'), index = False, encoding = 'utf-8')

    print(f'municipios: {len(mun)} ({(mun.metodo == "punto_interior").sum()} con punto interior)')
    print(f'nodos: {len(nodos)}; con coordenadas: {nodos.lat.notna().sum()}')
    print(nodos.groupby('sistema').lat.apply(lambda s: f'{s.notna().sum()}/{len(s)}').to_string())
    print(f'nombre de municipio distinto al de INEGI: {(nodos.municipio_coincide == False).sum()}')
    sin = nodos[nodos.lat.isna()]
    if len(sin):
        print('sin coordenadas:\n' + sin[['clave', 'nombre', 'entidad', 'municipio']].to_string(index = False))


if __name__ == '__main__':
    main()
