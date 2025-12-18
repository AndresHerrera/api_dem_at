// Cargar variables de entorno
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const GeoTIFFReader = require('./geotiff-reader');

const app = express();
const PORT = process.env.PORT || 3000;

// Ruta a la carpeta con los archivos GeoTIFF
const GEOTIFF_DIRECTORY = process.env.GEOTIFF_DIRECTORY || './geodata/';

// Inicializar el lector de GeoTIFF
const geoTiffReader = new GeoTIFFReader(GEOTIFF_DIRECTORY);

// Middleware
// Configurar CORS con origen personalizado si está definido
const corsOptions = process.env.CORS_ORIGIN 
  ? { origin: process.env.CORS_ORIGIN === '*' ? '*' : process.env.CORS_ORIGIN.split(',') }
  : {};
app.use(cors(corsOptions));
app.use(express.json());

// Endpoint para obtener la elevación
app.get('/get-elevation', async (req, res) => {
  try {
    const { lat, lon, latitude, longitude } = req.query;

    // Aceptar tanto 'lat'/'lon' como 'latitude'/'longitude'
    const latValue = parseFloat(lat || latitude);
    const lonValue = parseFloat(lon || longitude);

    // Validar que las coordenadas sean números válidos
    if (isNaN(latValue) || isNaN(lonValue)) {
      return res.status(400).json({
        error: 'Coordenadas inválidas',
        message: 'Debe proporcionar latitud y longitud válidas como parámetros de consulta',
        example: '/get-elevation?lat=3.4399&lon=-76.5197'
      });
    }

    // Validar rango de coordenadas
    if (latValue < -90 || latValue > 90) {
      return res.status(400).json({
        error: 'Latitud inválida',
        message: 'La latitud debe estar entre -90 y 90 grados'
      });
    }

    if (lonValue < -180 || lonValue > 180) {
      return res.status(400).json({
        error: 'Longitud inválida',
        message: 'La longitud debe estar entre -180 y 180 grados'
      });
    }

    // Obtener la elevación
    const result = await geoTiffReader.getElevation(latValue, lonValue);

    if (result.error) {
      return res.status(404).json(result);
    }

    res.json({
      success: true,
      elevation: result.elevation,
      latitude: result.latitude,
      longitude: result.longitude,
      sourceFile: result.sourceFile,
      spatialResolution: result.spatialResolution,
      unit: 'meters'
    });

  } catch (error) {
    console.error('Error al obtener elevación:', error);
    res.status(500).json({
      error: 'Error interno del servidor',
      message: error.message
    });
  }
});

// Endpoint para obtener información de los archivos GeoTIFF
app.get('/get-files-info', async (req, res) => {
  try {
    const filesInfo = await geoTiffReader.getFilesInfo();
    res.json({
      success: true,
      totalFiles: filesInfo.length,
      files: filesInfo
    });
  } catch (error) {
    console.error('Error al obtener información de archivos:', error);
    res.status(500).json({
      error: 'Error interno del servidor',
      message: error.message
    });
  }
});

// Endpoint de salud
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'API de Elevación GeoTIFF',
    timestamp: new Date().toISOString()
  });
});

// Inicializar la carga de archivos al iniciar el servidor
async function initialize() {
  try {
    console.log('Inicializando servidor...');
    console.log(`Buscando archivos GeoTIFF en: ${GEOTIFF_DIRECTORY}`);
    await geoTiffReader.loadGeoTIFFFiles();
    console.log('--------------------------------');
    console.log('Servidor listo para recibir peticiones');
    console.log('--------------------------------');
  } catch (error) {
    console.error('Error al inicializar:', error);
    console.error('Asegúrese de que la ruta a los archivos GeoTIFF sea correcta');
  }
}

// Iniciar servidor
app.listen(PORT, () => {
  console.log('--------------------------------');
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log('--------------------------------');
  initialize();
});

module.exports = app;

