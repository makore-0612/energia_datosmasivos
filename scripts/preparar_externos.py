#!/usr/bin/env python3
'''
Descarga y aligera las capas externas que usa la página web: centrales eléctricas, líneas de transmisión,
proyectos de generación de la CFE y el contorno de los estados.

Fuentes (secundarias, sin licencia declarada; se citan como tales en el reporte y en la página):
    github.com/IvanMGro/sistema-electrico-nacional-mx, commit 63e0b34 (julio de 2026)
        Electricidad/Centrales_Electricas_PLANEAS_Feb_2024   centrales con coordenadas, febrero de 2024
        Electricidad/LT_Operacion_Abril2024                  líneas de transmisión en operación, abril de 2024
        cfe_plan_expansion.xlsx, cfe_esquema_mixto.xlsx      proyectos de generación de la CFE
    github.com/IvanMGro/CENACE, commit d387142 (enero de 2022)
        MexicoSHP2.zip                                       contorno de los estados (INEGI, 1:250,000)

Uso:
    python scripts/preparar_externos.py

Salidas en data/externos/ (los originales quedan en data/externos/originales/, fuera de git):
    centrales.csv          una fila por central, con tecnología unificada, fase, MW, coordenadas y municipio
    proyectos_cfe.csv      proyectos del plan de expansión y del esquema mixto de la CFE, con coordenadas
    lineas.geojson         trazos simplificados con nombre, tensión y longitud
    estados.geojson        un polígono simplificado por estado
'''
import os
import urllib.request
import zipfile

import geopandas as gpd
import pandas as pd
from shapely import wkt

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SALIDA = os.path.join(RAIZ, 'data', 'externos')
ORIGINALES = os.path.join(SALIDA, 'originales')

SEN = 'https://raw.githubusercontent.com/IvanMGro/sistema-electrico-nacional-mx/63e0b34e05004293bc007948f1d833d49989e3c8/'
CENACE = 'https://raw.githubusercontent.com/IvanMGro/CENACE/d38714207e0c4c0286caa601bf6f07390f12921c/'
CAPAS = {'Centrales_Electricas_PLANEAS_Feb_2024': 'Electricidad/Centrales_Electricas_PLANEAS_Feb_2024/',
         'LT_Operacion_Abril2024': 'Electricidad/LT_Operacion_Abril2024/'}
TOLERANCIA_LINEAS = 0.003     # grados (unos 300 m)
TOLERANCIA_ESTADOS = 0.02     # grados (unos 2 km): basta para un mapa del país
DECIMALES = 3                 # unos 100 m: basta para un mapa del país

TECNOLOGIAS = {'Turbina Hidraulica': 'Turbina Hidráulica', 'Carboelectrica': 'Carboeléctrica'}


def descargar(url, destino):
    '''
    Función que descarga un archivo si todavía no existe en disco

    inputs:
    --------
        url (str): Dirección del archivo
        destino (str): Ruta local donde se guarda

    outputs:
    --------
        str: La ruta local
    '''
    if not os.path.exists(destino):
        os.makedirs(os.path.dirname(destino), exist_ok = True)
        urllib.request.urlretrieve(url, destino)
    return destino


def descargar_todo():
    '''
    Función que descarga las capas originales en data/externos/originales/

    outputs:
    --------
        dict: Ruta local de cada capa o archivo
    '''
    rutas = {}
    for nombre, carpeta in CAPAS.items():
        for ext in ['shp', 'shx', 'dbf', 'prj']:
            descargar(f'{SEN}{carpeta}{nombre}.{ext}', os.path.join(ORIGINALES, f'{nombre}.{ext}'))
        rutas[nombre] = os.path.join(ORIGINALES, f'{nombre}.shp')
    for archivo in ['cfe_plan_expansion.xlsx', 'cfe_esquema_mixto.xlsx']:
        rutas[archivo] = descargar(SEN + archivo, os.path.join(ORIGINALES, archivo))
    rutas['MexicoSHP2.zip'] = descargar(CENACE + 'MexicoSHP2.zip', os.path.join(ORIGINALES, 'MexicoSHP2.zip'))
    return rutas


def preparar_centrales(ruta):
    '''
    Función que reduce la capa de centrales a una tabla con las columnas útiles

    inputs:
    --------
        ruta (str): Shapefile de centrales de PLANEAS

    outputs:
    --------
        pandas.DataFrame: Una fila por central, con coordenadas en lat y lon
    '''
    c = gpd.read_file(ruta, encoding = 'utf-8')
    tabla = pd.DataFrame({
        'id': c['id'].astype(int), 'central': c['central'].str.strip(), 'tecnologia': c['tecno_simp'].replace(TECNOLOGIAS),
        'tecnologia_detalle': c['tecnologia'], 'energetico': c['energet_pr'], 'fase': c['fase_simp'],
        'cap_mw': c['cap_mw'].round(3), 'gen_gwh': c['gen_gwh'].round(2), 'anio_operacion': c['fecha_oper'].astype('Int64'),
        'empresa': c['empresa'], 'matriz': c['matriz'], 'sector': c['sector'], 'modalidad': c['modalidad'],
        'cve_ent': c['cve_ent'], 'cvegeo': c['cvegeomun'], 'entidad': c['nom_ent'], 'municipio': c['nom_mun'],
        'lat': c.geometry.y.round(5), 'lon': c.geometry.x.round(5)})
    return tabla.sort_values('id').reset_index(drop = True)


def preparar_proyectos_cfe(ruta_plan, ruta_mixto):
    '''
    Función que une los proyectos del plan de expansión y del esquema mixto de la CFE

    inputs:
    --------
        ruta_plan (str): cfe_plan_expansion.xlsx (coordenadas en texto WKT)
        ruta_mixto (str): cfe_esquema_mixto.xlsx (coordenadas en columnas Lat y Long)

    outputs:
    --------
        pandas.DataFrame: Una fila por proyecto, con su origen
    '''
    plan = pd.read_excel(ruta_plan)
    puntos = plan['geometry'].map(wkt.loads)
    plan = pd.DataFrame({'proyecto': plan['Proyecto'], 'tecnologia': plan['Tecnología'], 'cap_mw': plan['Capacidad'],
                         'empresa': plan['Empresa'], 'modalidad': plan['Modalidad'],
                         'entrada_operacion': plan['Entrada en Operación'].astype(str), 'ubicacion': plan['Estado'],
                         'lat': [p.y for p in puntos], 'lon': [p.x for p in puntos], 'fuente': None,
                         'origen': 'CFE, plan de expansión'})
    mixto = pd.read_excel(ruta_mixto)
    fuentes = mixto[['Fuente', 'Fuente II']].apply(lambda f: ' ; '.join(str(x) for x in f if pd.notna(x)), axis = 1)
    mixto = pd.DataFrame({'proyecto': mixto['Proyecto'], 'tecnologia': mixto['Tecnología'], 'cap_mw': mixto['Capacidad'],
                          'empresa': mixto['Empresa'], 'modalidad': mixto['Modalidad'],
                          'entrada_operacion': mixto['Entrada en Operación'].astype('string'), 'ubicacion': mixto['Región'],
                          'lat': mixto['Lat'], 'lon': mixto['Long'], 'fuente': fuentes, 'origen': 'CFE, esquema mixto'})
    proyectos = pd.concat([plan, mixto], ignore_index = True)
    proyectos[['lat', 'lon']] = proyectos[['lat', 'lon']].round(5)
    return proyectos


def preparar_lineas(ruta):
    '''
    Función que simplifica los trazos de las líneas de transmisión

    inputs:
    --------
        ruta (str): Shapefile de líneas en operación

    outputs:
    --------
        geopandas.GeoDataFrame: Trazos simplificados con nombre, tensión y longitud
    '''
    l = gpd.read_file(ruta, encoding = 'utf-8')
    l = gpd.GeoDataFrame({'nombre': l['nombre_lt'].str.strip(), 'tension_kv': l['tension_kv'], 'longitud_km': l['longi_km']},
                         geometry = l.geometry.simplify(TOLERANCIA_LINEAS, preserve_topology = False), crs = l.crs)
    return l[~l.geometry.is_empty]


def preparar_estados(ruta_zip):
    '''
    Función que junta las islas de cada estado en un solo polígono y lo simplifica

    inputs:
    --------
        ruta_zip (str): MexicoSHP2.zip con el shapefile destdv250k_2gw

    outputs:
    --------
        geopandas.GeoDataFrame: Un polígono por estado, con su clave y nombre
    '''
    e = gpd.read_file(f'zip://{ruta_zip}!MexicoSHP2/destdv250k_2gw.shp')
    e = e.dissolve(by = 'NUM_EDO', as_index = False, aggfunc = {'ENTIDAD': 'first'})
    e['geometry'] = e.geometry.simplify(TOLERANCIA_ESTADOS, preserve_topology = True)
    return e.rename(columns = {'NUM_EDO': 'cve_ent', 'ENTIDAD': 'entidad'})[['cve_ent', 'entidad', 'geometry']]


def guardar_geojson(gdf, nombre):
    '''
    Función que guarda una capa como GeoJSON con coordenadas redondeadas

    inputs:
    --------
        gdf (geopandas.GeoDataFrame): Capa en EPSG:4326
        nombre (str): Nombre del archivo en data/externos/

    outputs:
    --------
        float: Tamaño del archivo en KB
    '''
    ruta = os.path.join(SALIDA, nombre)
    gdf.to_crs(4326).to_file(ruta, driver = 'GeoJSON', COORDINATE_PRECISION = DECIMALES)
    return os.path.getsize(ruta) / 1e3


if __name__ == '__main__':
    rutas = descargar_todo()
    centrales = preparar_centrales(rutas['Centrales_Electricas_PLANEAS_Feb_2024'])
    centrales.to_csv(os.path.join(SALIDA, 'centrales.csv'), index = False)
    proyectos = preparar_proyectos_cfe(rutas['cfe_plan_expansion.xlsx'], rutas['cfe_esquema_mixto.xlsx'])
    proyectos.to_csv(os.path.join(SALIDA, 'proyectos_cfe.csv'), index = False)
    kb_lineas = guardar_geojson(preparar_lineas(rutas['LT_Operacion_Abril2024']), 'lineas.geojson')
    kb_estados = guardar_geojson(preparar_estados(rutas['MexicoSHP2.zip']), 'estados.geojson')
    print(f'centrales.csv: {len(centrales):,} centrales, {centrales.loc[centrales["fase"] == "En operación", "cap_mw"].sum():,.0f} MW en operación')
    print(f'proyectos_cfe.csv: {len(proyectos)} proyectos, {proyectos["cap_mw"].sum():,.0f} MW')
    print(f'lineas.geojson: {kb_lineas:,.0f} KB')
    print(f'estados.geojson: {kb_estados:,.0f} KB')
