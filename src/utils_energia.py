'''
Funciones y constantes compartidas por los notebooks del proyecto de precios nodales del SEN.

Contiene la lectura de los archivos originales (precios del CENACE y catálogo de NodosP), la lectura de los
archivos procesados del contrato de datos (data/procesados/), las funciones de guardado de figuras y tablas,
la normalización de nombres y la paleta fija de los centros de control.

Todos los notebooks lo importan; un cambio aquí afecta a todos.
'''
import glob
import os
import re
import unicodedata

import numpy as np
import pandas as pd

# ---------------------------------------------------------------- rutas
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RUTA_DATOS = os.path.join(RAIZ, 'data')
RUTA_PROCESADOS = os.path.join(RUTA_DATOS, 'procesados')
RUTA_FIGURAS = os.path.join(RAIZ, 'figuras')
RUTA_RESULTADOS = os.path.join(RAIZ, 'resultados')

# ---------------------------------------------------------------- constantes
SEMILLA = 42
UMBRAL_CONGESTION = 10.0          # $/MWh: |C| a partir del cual una hora cuenta como congestionada (EDA, Sección 8.1)
UMBRAL_GEMELOS = 0.999            # correlación de la componente nodal para considerar gemelos a dos nodos
MESES = {8: 'agosto', 9: 'septiembre', 10: 'octubre'}
MESES_ARCHIVO = {'Ago': 8, 'Sep': 9, 'Oct': 10}

# Paleta categórica fija: el color sigue a la entidad, no a su rango
CCR_ORDEN = ['CENTRAL', 'ORIENTAL', 'OCCIDENTAL', 'NOROESTE', 'NORTE', 'NORESTE', 'PENINSULAR', 'No Aplica']
COLORES_CCR = dict(zip(CCR_ORDEN, ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#9c9c9c']))
COLORES_COMPONENTE = {'energía': '#257de0', 'pérdidas': '#f2a600', 'congestión': '#ec4647'}
TINTA, TINTA_SUAVE = '#191919', '#666666'

NOMBRES_PRECIOS = {'Fecha': 'fecha', 'Hora': 'hora', 'Clave del nodo': 'nodo', 'Precio marginal local ($/MWh)': 'pml',
                   'Componente de energia ($/MWh)': 'energia', 'Componente de perdidas ($/MWh)': 'perdidas',
                   'Componente de congestion ($/MWh)': 'congestion'}
COLUMNAS_PRECIO = ['pml', 'energia', 'perdidas', 'congestion', 'nodal']

COLUMNAS_CATALOGO = ['sistema', 'ccr', 'zona_carga', 'clave', 'nombre', 'tension_kv',
                     'carga_directa', 'carga_indirecta', 'gen_directa', 'gen_indirecta',
                     'zona_op_transmision', 'gerencia_transmision', 'zona_distribucion', 'gerencia_distribucion',
                     'clave_entidad', 'entidad', 'clave_municipio', 'municipio', 'region_transmision']


# ---------------------------------------------------------------- gráficas y guardado
def configurar_graficas():
    '''
    Función que fija el estilo de matplotlib usado en todos los notebooks

    inputs:
    --------
        None

    outputs:
    --------
        None
    '''
    import matplotlib.pyplot as plt
    plt.rcParams.update({'figure.dpi': 110, 'axes.spines.top': False, 'axes.spines.right': False,
                         'axes.edgecolor': TINTA_SUAVE, 'axes.labelcolor': TINTA, 'xtick.color': TINTA_SUAVE,
                         'ytick.color': TINTA_SUAVE, 'axes.grid': True, 'grid.color': '#e6e6e6', 'grid.linewidth': 0.6,
                         'axes.titleweight': 'normal', 'legend.frameon': False, 'savefig.facecolor': 'white'})
    pd.set_option('display.max_colwidth', 80)
    pd.set_option('display.width', 200)


def crear_carpetas(*carpetas):
    '''
    Función que crea las carpetas de salida si no existen

    inputs:
    --------
        carpetas (str): Rutas de las carpetas

    outputs:
    --------
        None
    '''
    for carpeta in carpetas:
        os.makedirs(carpeta, exist_ok = True)


def guardar(fig, nombre, etapa):
    '''
    Función que guarda una figura en figuras/<etapa>/ a 150 dpi con fondo blanco

    inputs:
    --------
        fig (matplotlib.figure.Figure): Figura a guardar
        nombre (str): Nombre del archivo sin extensión
        etapa (str): Subcarpeta de figuras ('eda', 'prep', 'sim', 'cong', 'rec')

    outputs:
    --------
        None
    '''
    carpeta = os.path.join(RUTA_FIGURAS, etapa)
    os.makedirs(carpeta, exist_ok = True)
    fig.savefig(os.path.join(carpeta, f'{nombre}.png'), bbox_inches = 'tight', dpi = 150, facecolor = 'white')


def guardar_csv(df, nombre, index = False):
    '''
    Función que guarda una tabla en resultados/ (el nombre ya debe llevar su prefijo: prep_, sim_, cong_, rec_, res_)

    inputs:
    --------
        df (pandas.DataFrame): Tabla a guardar
        nombre (str): Nombre del archivo sin extensión
        index (bool): Si se guarda el índice

    outputs:
    --------
        None
    '''
    os.makedirs(RUTA_RESULTADOS, exist_ok = True)
    df.to_csv(os.path.join(RUTA_RESULTADOS, f'{nombre}.csv'), index = index, encoding = 'utf-8')


def normalizar(texto):
    '''
    Función que normaliza un nombre para comparar entre fuentes: sin acentos, en mayúsculas y con espacios colapsados

    inputs:
    --------
        texto (str): Nombre original

    outputs:
    --------
        str: Nombre normalizado
    '''
    texto = unicodedata.normalize('NFKD', str(texto)).encode('ascii', 'ignore').decode()
    return re.sub(r'\s+', ' ', texto).strip().upper()


# ---------------------------------------------------------------- archivos originales
def rutas_precios():
    '''
    Función que lista los seis reportes de precios en orden cronológico

    inputs:
    --------
        None

    outputs:
    --------
        list: Rutas de los CSV, de la primera quincena de agosto a la segunda de octubre
    '''
    rutas = glob.glob(os.path.join(RUTA_DATOS, 'precios', '*.csv'))
    return sorted(rutas, key = lambda r: (MESES_ARCHIVO[re.search(r'Mes (\w{3})', r).group(1)], r))


def cargar_precios_csv(ruta):
    '''
    Función que lee un reporte quincenal de precios marginales locales del MDA (salta las 7 líneas de metadatos)

    inputs:
    --------
        ruta (str): Ruta del archivo .csv

    outputs:
    --------
        pandas.DataFrame: Precios con columnas renombradas (fecha, hora, nodo, pml, energia, perdidas, congestion)
    '''
    df = pd.read_csv(ruta, skiprows = 7, skipinitialspace = True, encoding = 'latin-1')
    df.columns = [c.strip() for c in df.columns]
    return df.rename(columns = NOMBRES_PRECIOS)


def leer_precios_csv(rutas = None):
    '''
    Función que lee y une los reportes de precios con tipos compactos y agrega las columnas derivadas

    inputs:
    --------
        rutas (list): Rutas de los CSV; None usa los seis reportes de data/precios/

    outputs:
    --------
        pandas.DataFrame: tiempo, nodo (category), pml, energia, perdidas, congestion, nodal (float32), mes y hora_dia
    '''
    rutas = rutas_precios() if rutas is None else rutas
    df = pd.concat([cargar_precios_csv(r) for r in rutas], ignore_index = True)
    fecha = pd.to_datetime(df['fecha'])
    salida = pd.DataFrame({'tiempo': fecha + pd.to_timedelta(df['hora'] - 1, unit = 'h'),
                           'nodo': df['nodo'].astype('category')})
    for c in ['pml', 'energia', 'perdidas', 'congestion']:
        salida[c] = df[c].astype('float32')
    # La componente nodal se calcula en float64 y luego se compacta, para no acumular error de redondeo
    salida['nodal'] = (df['perdidas'] + df['congestion']).astype('float32')
    salida['mes'] = fecha.dt.month.astype('int8')
    salida['hora_dia'] = df['hora'].astype('int8')
    return salida


def ruta_catalogo(version = '2026-10-23'):
    '''
    Función que encuentra el archivo del catálogo de NodosP de una versión

    inputs:
    --------
        version (str): Fecha de la versión en formato AAAA-MM-DD

    outputs:
    --------
        str: Ruta del archivo .xlsx
    '''
    return [r for r in glob.glob(os.path.join(RUTA_DATOS, 'nodos', '*.xlsx')) if f'v{version}' in r][0]


def cargar_catalogo(ruta = None):
    '''
    Función que lee una versión del catálogo de NodosP (dos filas de encabezado) y renombra sus columnas

    inputs:
    --------
        ruta (str): Ruta del archivo .xlsx; None usa la versión del 23 de octubre de 2026

    outputs:
    --------
        pandas.DataFrame: Catálogo con columnas renombradas y espacios recortados
    '''
    df = pd.read_excel(ruta_catalogo() if ruta is None else ruta, sheet_name = 0, header = 1)
    df.columns = COLUMNAS_CATALOGO
    for c in df.columns.drop('tension_kv'):
        df[c] = df[c].astype(str).str.strip()
    return df


# ---------------------------------------------------------------- archivos procesados (contrato de datos)
def leer_precios(meses = None, columnas = None):
    '''
    Función que lee data/procesados/precios.parquet y restaura los tipos del contrato de datos

    inputs:
    --------
        meses (list): Meses a leer (8, 9, 10); None lee todos
        columnas (list): Columnas a leer; None lee todas

    outputs:
    --------
        pandas.DataFrame: Precios en formato largo con mes como entero y nodo como categoría
    '''
    filtros = None if meses is None else [('mes', 'in', list(meses))]
    df = pd.read_parquet(os.path.join(RUTA_PROCESADOS, 'precios.parquet'), columns = columnas, filters = filtros)
    if 'mes' in df:
        df['mes'] = df['mes'].astype(int).astype('int8')
    if 'nodo' in df:
        df['nodo'] = df['nodo'].astype(str).astype('category')
    orden = [c for c in ['tiempo', 'nodo'] if c in df]
    return df.sort_values(orden).reset_index(drop = True) if orden else df


def leer_matriz(variable = 'nodal'):
    '''
    Función que lee una matriz hora × nodo de data/procesados/

    inputs:
    --------
        variable (str): 'nodal', 'congestion' o 'pml'

    outputs:
    --------
        pandas.DataFrame: Índice tiempo (2,208 horas) y una columna por nodo completo (2,457), en float32
    '''
    return pd.read_parquet(os.path.join(RUTA_PROCESADOS, f'matriz_{variable}.parquet'))


def leer_clases():
    '''
    Función que lee la tabla de clases de nodos gemelos

    inputs:
    --------
        None

    outputs:
    --------
        pandas.DataFrame: nodo, clase, representante y es_representante
    '''
    return pd.read_csv(os.path.join(RUTA_PROCESADOS, 'clases_gemelos.csv'))


def leer_canastas(meses = None):
    '''
    Función que lee las canastas de co-congestión (una por hora) como listas de ítems

    inputs:
    --------
        meses (list): Meses a leer (8, 9, 10); None lee todos

    outputs:
    --------
        pandas.DataFrame: tiempo, mes e items (lista de textos 'c012+' / 'c012-')
    '''
    df = pd.read_parquet(os.path.join(RUTA_PROCESADOS, 'canastas.parquet'))
    df['items'] = df['items'].map(lambda x: [str(i) for i in x])
    if meses is not None:
        df = df[df['mes'].isin(meses)].reset_index(drop = True)
    return df


def leer_atributos():
    '''
    Función que lee la tabla de atributos por nodo

    inputs:
    --------
        None

    outputs:
    --------
        pandas.DataFrame: Una fila por nodo con jerarquía, tensión, coordenadas, congestión, spread y perfil horario
    '''
    return pd.read_csv(os.path.join(RUTA_PROCESADOS, 'atributos_nodos.csv'), dtype = {'cvegeo': str})


def matriz_correlacion(M):
    '''
    Función que calcula la correlación de Pearson entre las columnas de una matriz hora × nodo

    inputs:
    --------
        M (pandas.DataFrame): Matriz con una columna por nodo y sin nulos

    outputs:
    --------
        numpy.ndarray: Matriz de correlaciones nodo × nodo en float64
    '''
    return np.corrcoef(M.to_numpy(dtype = np.float64), rowvar = False)
