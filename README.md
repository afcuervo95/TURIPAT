# TURIPAT · Turismo Patrimonial Inteligente

> 🌾 PWA que convierte el recorrido improvisado del turista en una ruta hecha a su medida —
> y que le sirve al comercio local. Desarrollada en **Pereira, Risaralda (Colombia)** como
> proyecto académico universitario.

`Angular` · `TypeScript` · `Node.js` · `Express` · `MongoDB` · `REST API` · `PWA`

---

## 🎯 El problema

El turista camina. El taller no aparece. Y el comercio promociona a ciegas.

| El turista | El taller | El comercio |
|---|---|---|
| Recorre sin saber qué hay: qué talleres están abiertos, qué ofertas existen ni cuánto tiempo le queda. | Está a dos cuadras, con artesanía propia, y su suerte depende de que alguien pase por la puerta. | Lanza una promoción y no puede responder la pregunta más básica: **¿cuánta gente va a llegar?** |

No hay nada que conecte **al que recorre** con **el que está a dos cuadras**. TURIPAT es ese puente.

## 💡 La solución

Un ecosistema que conecta a tres actores:

- 🧭 **El visitante** — recibe rutas armadas según su tiempo, intereses y cercanía; lugares abiertos en su ventana horaria y alternativas si algo está cerrado.
- 🏪 **El comerciante** — administra su local, publica promociones, genera su código QR y canjea cupones en caja.
- 🛡️ **El administrador** — cuida el catálogo de categorías y los sitios patrimoniales de la plataforma.

## ✨ Funcionalidades

### Visitante
- Rutas inteligentes sugeridas (intereses · tiempo disponible · ritmo de la visita)
- Mapa vivo de la ruta con paradas reordenables, y eliminación con reemplazo sugerido
- Ficha del lugar con promociones y «Cómo llegar»
- Historial de itinerarios guardados («Mis itinerarios»)
- Creación de cuenta e inicio de sesión

### Comerciante
- Registro con NIT (verificación módulo 11) e inicio de sesión con roles
- Perfil del local: nombre, dirección, horario, tiempo de visita, categorías, GPS, historia cultural y fotografías («Mi negocio»)
- Código QR del local para check-in del visitante
- Promociones y cupones
- **Canje de cupones en caja**: validación por código o escaneo QR con la cámara, y canjes recientes

### Administrador
- Catálogo de categorías (crear, editar, activar/desactivar)
- Gestión de sitios patrimoniales (alta, edición, publicación)

## 🏗️ Arquitectura

```
front/   Angular (PWA) · standalone components · signals · Tailwind CSS
   │  HTTP · REST (JSON) · JWT
back/    Node.js + Express 5 · TypeScript · validación con Zod · Swagger
   │
DB       MongoDB (esquemas con validación $jsonSchema) · almacenamiento de media local
```

- **API REST** documentada con Swagger (`/api-docs`)
- **Autenticación JWT** con roles (`tourist` · `merchant` · `admin`), sesiones y refresh
- **Identidad anónima**: el visitante crea itinerarios sin cuenta
- Semilla de datos de desarrollo reproducible (`npm run seed`)

## 🚀 Cómo ejecutar el proyecto

```bash
# 1 · Backend (puerto 3000)
cd back
npm install
cp .env.example .env      # completar MONGODB_URI y JWT_SECRET
npm run db:setup          # crea colecciones, validadores e índices
npm run seed              # datos de ejemplo (cuentas, local, cupones)
npm run dev

# 2 · Frontend (puerto 4200/4201)
cd ../front
npm install
npm start
```

Cuentas de demostración (creadas por la semilla): administrador, comerciante y turista.

## 🧪 Calidad

- **+700 pruebas automáticas** entre front y back (Vitest · Angular TestBed · Supertest · MongoDB en memoria)
- Diseño responsive verificado en los 3 breakpoints del diseño (escritorio · tableta · móvil)
- Interfaz en español, accesible (etiquetas aria, navegación por teclado, contraste)
- Vistas con respaldo de datos: nunca se muestran en blanco aunque el backend no responda

## 👥 Equipo

Proyecto colaborativo desarrollado como trabajo académico en equipo.

| Rol | Integrante |
|---|---|
| Frontend · vistas e integración | **Andres Cuervo** |
| Backend · API y modelo de datos | Kenier Steven Morales |
| Frontend · integración y calidad | Andrey Jiménez |
| Liderazgo de proyecto | Mauro |

## 📄 Nota

Este repositorio es la versión consolidada del proyecto con fines de portafolio.
El desarrollo original se realizó en los repositorios del equipo (`TURIPAT-FRONT` y `TURIPAT-BACK`).
