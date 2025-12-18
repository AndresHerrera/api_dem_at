# API REST para Obtención de Elevación desde GeoTIFF

API REST que permite obtener valores de elevación a partir de coordenadas de latitud y longitud, utilizando archivos GeoTIFF.

## Requisitos

- Node.js (versión 14 o superior)
- Archivos GeoTIFF en carpeta designada: `.geodata/`

## Instalación

1. Instalar las dependencias:
```bash
npm install
```

2. Configurar las variables de entorno:
   - Edita el archivo `.env` si necesitas cambiar la ruta de los archivos GeoTIFF o el puerto del servidor

## Uso

1. Iniciar el servidor:
```bash
npm start
```

El servidor se iniciará en `http://localhost:3000` por defecto.

## Endpoints

### GET /get-elevation

Obtiene el valor de elevación para una coordenada específica.

**Parámetros de consulta:**
- `lat` o `latitude`: Latitud (requerido, entre -90 y 90)
- `lon` o `longitude`: Longitud (requerido, entre -180 y 180)

**Ejemplo de petición:**
```
GET http://localhost:3000/get-elevation?lat=3.4399&lon=-76.5197
```

**Respuesta exitosa (200):**
```json
{
  "success": true,
  "elevation": 520.5,
  "latitude": 3.4399,
  "longitude": -76.5197,
  "sourceFile": "gebco_2025_sub_ice_topo_geotiff.tif",
  "spatialResolution": {
    "degreesPerPixel": 0.00083333,
    "resolutionX": 0.00083333,
    "resolutionY": 0.00083333,
    "metersPerPixel": 92.77,
    "resolutionXMeters": 92.77,
    "resolutionYMeters": 92.77
  },
  "unit": "meters"
}
```

**Respuesta cuando no se encuentra la coordenada (404):**
```json
{
  "elevation": null,
  "latitude": -33.4489,
  "longitude": -70.6693,
  "sourceFile": null,
  "error": "Coordenada no encontrada en ningún archivo GeoTIFF"
}
```

### GET /get-files-info

Obtiene información sobre todos los archivos GeoTIFF disponibles.

**Ejemplo de petición:**
```
GET http://localhost:3000/get-files-info
```

**Respuesta:**
```json
{
  "success": true,
  "totalFiles": 2,
  "files": [
    {
      "fileName": "high_resolution.tif",
      "spatialResolution": {
        "degreesPerPixel": 0.0001,
        "resolutionX": 0.0001,
        "resolutionY": 0.0001,
        "metersPerPixel": 11.13,
        "resolutionXMeters": 11.13,
        "resolutionYMeters": 11.13,
        "note": "Mayor resolución = menor valor"
      },
      "bbox": {
        "minX": -180,
        "minY": -90,
        "maxX": 180,
        "maxY": 90
      },
      "dimensions": {
        "width": 3600000,
        "height": 1800000
      },
      "error": null
    },
    {
      "fileName": "low_resolution.tif",
      "spatialResolution": {
        "degreesPerPixel": 0.00833333,
        "resolutionX": 0.00833333,
        "resolutionY": 0.00833333,
        "metersPerPixel": 927.67,
        "resolutionXMeters": 927.67,
        "resolutionYMeters": 927.67,
        "note": "Mayor resolución = menor valor"
      },
      "bbox": {
        "minX": -180,
        "minY": -90,
        "maxX": 180,
        "maxY": 90
      },
      "dimensions": {
        "width": 43200,
        "height": 21600
      },
      "error": null
    }
  ]
}
```

**Nota:** Los archivos están ordenados por resolución espacial de mayor a menor (el archivo con menor valor de `degreesPerPixel` o `metersPerPixel` tiene mayor resolución y aparece primero).

### GET /health

Endpoint de salud del servicio.

**Ejemplo de petición:**
```
GET http://localhost:3000/health
```

**Respuesta:**
```json
{
  "status": "ok",
  "service": "API de Elevación GeoTIFF",
  "timestamp": "2025-01-27T10:30:00.000Z"
}
```

## Configuración

### Variables de Entorno

El proyecto utiliza un archivo `.env` para configurar las variables de entorno. 

```env
# Puerto del servidor
PORT=3000

# Ruta a la carpeta con los archivos GeoTIFF
# En Windows, usar barras invertidas dobles
GEOTIFF_DIRECTORY=C:\\Users\\User\\Downloads\\gebco_2025_sub_ice_topo_geotiff

# Configuración opcional de CORS (dejar vacío o usar * para permitir todos)
# CORS_ORIGIN=*
```

**Variables disponibles:**
- `PORT`: Puerto en el que correrá el servidor (por defecto: 3000)
- `GEOTIFF_DIRECTORY`: Ruta completa a la carpeta que contiene los archivos GeoTIFF
- `CORS_ORIGIN`: Origen permitido para CORS (opcional, por defecto permite todos)

