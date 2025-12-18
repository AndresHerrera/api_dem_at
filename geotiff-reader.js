const { fromFile } = require('geotiff');
const fs = require('fs').promises;
const path = require('path');

class GeoTIFFReader {
  constructor(geotiffDirectory) {
    this.geotiffDirectory = geotiffDirectory;
    this.tiffFiles = [];
    this.loadedTiffs = new Map();
    this.filesMetadata = []; // Almacena metadatos con resolución espacial
  }

  /**
   * Convierte grados a metros
   * @param {number} degrees - Grados a convertir
   * @param {number} latitude - Latitud para calcular la conversión de longitud (opcional)
   * @param {boolean} isLongitude - Si es true, calcula para longitud (varía con latitud)
   * @returns {number} Metros equivalentes
   */
  degreesToMeters(degrees, latitude = 0, isLongitude = false) {
    // 1 grado de latitud ≈ 111,320 metros (constante)
    const metersPerDegreeLatitude = 111320;
    
    if (isLongitude) {
      // 1 grado de longitud ≈ 111,320 * cos(latitud) metros
      const latRad = (latitude * Math.PI) / 180;
      return degrees * metersPerDegreeLatitude * Math.cos(latRad);
    } else {
      // Para latitud, es constante
      return degrees * metersPerDegreeLatitude;
    }
  }

  /**
   * Calcula la resolución espacial de un archivo GeoTIFF
   * Retorna la resolución en grados por píxel y metros por píxel
   */
  async calculateSpatialResolution(fileName) {
    try {
      const tiff = await this.loadTiff(fileName);
      const image = await tiff.getImage();
      const bbox = image.getBoundingBox();
      const width = image.getWidth();
      const height = image.getHeight();

      const [minX, minY, maxX, maxY] = bbox;
      
      // Calcular resolución en grados por píxel
      const resolutionX = (maxX - minX) / width;
      const resolutionY = (maxY - minY) / height;
      
      // Usar la resolución promedio (o la menor para ser más estricto)
      // Menor valor = mayor resolución
      const avgResolution = (resolutionX + resolutionY) / 2;
      
      // Calcular latitud promedio para conversión de longitud a metros
      const avgLatitude = (minY + maxY) / 2;
      
      // Calcular resolución en metros por píxel
      const resolutionXMeters = this.degreesToMeters(resolutionX, avgLatitude, true);
      const resolutionYMeters = this.degreesToMeters(resolutionY, avgLatitude, false);
      const avgResolutionMeters = (resolutionXMeters + resolutionYMeters) / 2;
      
      return {
        fileName,
        resolutionX,
        resolutionY,
        avgResolution,
        resolutionXMeters,
        resolutionYMeters,
        avgResolutionMeters,
        bbox: { minX, minY, maxX, maxY },
        dimensions: { width, height }
      };
    } catch (error) {
      console.error(`Error al calcular resolución de ${fileName}:`, error);
      // Retornar una resolución muy alta (baja resolución) para que se procese al final
      return {
        fileName,
        resolutionX: Infinity,
        resolutionY: Infinity,
        avgResolution: Infinity,
        resolutionXMeters: Infinity,
        resolutionYMeters: Infinity,
        avgResolutionMeters: Infinity,
        bbox: null,
        dimensions: null,
        error: error.message
      };
    }
  }

  /**
   * Carga todos los archivos GeoTIFF de la carpeta y los ordena por resolución espacial
   */
  async loadGeoTIFFFiles() {
    try {
      const files = await fs.readdir(this.geotiffDirectory);
      const allFiles = files.filter(file => 
        file.toLowerCase().endsWith('.tif') || 
        file.toLowerCase().endsWith('.tiff') ||
        file.toLowerCase().endsWith('.geotiff')
      );
      
      console.log(`Encontrados ${allFiles.length} archivos GeoTIFF`);
      console.log('Calculando resolución espacial y ordenando archivos...');
      
      // Calcular resolución para cada archivo
      const metadataPromises = allFiles.map(file => this.calculateSpatialResolution(file));
      this.filesMetadata = await Promise.all(metadataPromises);
      
      // Ordenar por resolución espacial: de mayor a menor resolución
      // (menor avgResolution = mayor resolución)
      this.filesMetadata.sort((a, b) => a.avgResolution - b.avgResolution);
      
      // Actualizar la lista de archivos ordenada
      this.tiffFiles = this.filesMetadata.map(meta => meta.fileName);
      
      console.log('Archivos ordenados por resolución espacial (mayor a menor):');
      this.filesMetadata.forEach((meta, index) => {
        if (!meta.error) {
          const resolutionDegrees = meta.avgResolution.toFixed(8);
          const resolutionMeters = meta.avgResolutionMeters !== Infinity 
            ? meta.avgResolutionMeters.toFixed(2) 
            : 'N/A';
          console.log(`  ${index + 1}. ${meta.fileName}`);
          console.log(`     Resolución: ${resolutionDegrees}° por píxel (~${resolutionMeters} m por píxel)`);
        } else {
          console.log(`  ${index + 1}. ${meta.fileName} - Error: ${meta.error}`);
        }
      });
      
      return this.tiffFiles;
    } catch (error) {
      console.error('Error al leer la carpeta de GeoTIFF:', error);
      throw error;
    }
  }

  /**
   * Carga un archivo GeoTIFF en memoria si no está cargado
   */
  async loadTiff(fileName) {
    if (this.loadedTiffs.has(fileName)) {
      return this.loadedTiffs.get(fileName);
    }

    try {
      const filePath = path.join(this.geotiffDirectory, fileName);
      const tiff = await fromFile(filePath);
      this.loadedTiffs.set(fileName, tiff);
      return tiff;
    } catch (error) {
      console.error(`Error al cargar el archivo ${fileName}:`, error);
      throw error;
    }
  }

  /**
   * Obtiene el valor de elevación para una coordenada específica
   * Consulta los archivos ordenados por resolución espacial (mayor a menor)
   */
  async getElevation(latitude, longitude) {
    if (this.tiffFiles.length === 0 || this.filesMetadata.length === 0) {
      await this.loadGeoTIFFFiles();
    }

    // Intentar con cada archivo GeoTIFF ordenado por resolución (mayor a menor)
    // hasta encontrar uno que contenga la coordenada
    for (const metadata of this.filesMetadata) {
      const fileName = metadata.fileName;
      try {
        const tiff = await this.loadTiff(fileName);
        const image = await tiff.getImage();
        
        // Obtener el bbox (bounding box) de la imagen
        const bbox = image.getBoundingBox();
        const [minX, minY, maxX, maxY] = bbox;

        // Verificar si la coordenada está dentro del bbox
        if (longitude >= minX && longitude <= maxX && 
            latitude >= minY && latitude <= maxY) {
          
          // Obtener las dimensiones de la imagen
          const width = image.getWidth();
          const height = image.getHeight();

          // Calcular el pixel correspondiente a la coordenada
          const pixelX = Math.floor(((longitude - minX) / (maxX - minX)) * width);
          const pixelY = Math.floor(((maxY - latitude) / (maxY - minY)) * height);

          // Asegurar que los índices estén dentro de los límites
          const safeX = Math.max(0, Math.min(width - 1, pixelX));
          const safeY = Math.max(0, Math.min(height - 1, pixelY));

          // Leer el valor del pixel
          const rasters = await image.readRasters({
            window: [safeX, safeY, safeX + 1, safeY + 1],
            samples: [0]
          });

          const elevation = rasters[0][0];
          
          return {
            elevation: elevation !== null && elevation !== undefined ? elevation : null,
            latitude,
            longitude,
            sourceFile: fileName,
            spatialResolution: {
              degreesPerPixel: metadata.avgResolution,
              resolutionX: metadata.resolutionX,
              resolutionY: metadata.resolutionY,
              metersPerPixel: metadata.avgResolutionMeters !== Infinity ? metadata.avgResolutionMeters : null,
              resolutionXMeters: metadata.resolutionXMeters !== Infinity ? metadata.resolutionXMeters : null,
              resolutionYMeters: metadata.resolutionYMeters !== Infinity ? metadata.resolutionYMeters : null
            },
            bbox: {
              minX,
              minY,
              maxX,
              maxY
            }
          };
        }
      } catch (error) {
        // Continuar con el siguiente archivo si hay un error
        console.warn(`Error al procesar ${fileName}:`, error.message);
        continue;
      }
    }

    // Si no se encontró la coordenada en ningún archivo
    return {
      elevation: null,
      latitude,
      longitude,
      sourceFile: null,
      error: 'Coordenada no encontrada en ningún archivo GeoTIFF'
    };
  }

  /**
   * Obtiene información sobre todos los archivos GeoTIFF cargados
   * Incluye resolución espacial y ordenamiento
   */
  async getFilesInfo() {
    if (this.tiffFiles.length === 0 || this.filesMetadata.length === 0) {
      await this.loadGeoTIFFFiles();
    }

    // Retornar los metadatos ya calculados y ordenados
    return this.filesMetadata.map(meta => ({
      fileName: meta.fileName,
      spatialResolution: {
        degreesPerPixel: meta.avgResolution !== Infinity ? meta.avgResolution : null,
        resolutionX: meta.resolutionX !== Infinity ? meta.resolutionX : null,
        resolutionY: meta.resolutionY !== Infinity ? meta.resolutionY : null,
        metersPerPixel: meta.avgResolutionMeters !== Infinity ? meta.avgResolutionMeters : null,
        resolutionXMeters: meta.resolutionXMeters !== Infinity ? meta.resolutionXMeters : null,
        resolutionYMeters: meta.resolutionYMeters !== Infinity ? meta.resolutionYMeters : null,
        note: meta.avgResolution !== Infinity 
          ? 'Mayor resolución = menor valor' 
          : 'Error al calcular resolución'
      },
      bbox: meta.bbox || null,
      dimensions: meta.dimensions || null,
      error: meta.error || null
    }));
  }
}

module.exports = GeoTIFFReader;

