# Bichitos

Mascotas originales que viven en tu escritorio, evolucionan y te ayudan con tareas, recordatorios, pomodoro y atajos.

## Abrirlo en Windows
1. Instala [Node.js LTS](https://nodejs.org).
2. En esta página: **Code**, **Download ZIP**. Después, **Extraer todo**.
3. Entra en la carpeta donde está `package.json`, escribe `cmd` en la barra de direcciones y pulsa Intro.
4. Escribe `npm install` y, cuando termine, `npm start`.

Para crear el `.exe`: `npm run dist`. Queda en la carpeta `dist`.

## Uso
- **Clic** en una mascota: menú. **Arrastrar**: moverla o lanzarla.
- Al cerrar la ventana, la app sigue en la bandeja del sistema. Para cerrarla del todo: clic derecho en su icono, Salir.
- Tarea terminada: 15 de experiencia. Pomodoro completo: 40. Evoluciona en los niveles 4 y 8.
- Los datos se guardan solo en tu PC, en `%APPDATA%\bichitos\bichitos.json`.

- **Ventanas**: caminan por el borde superior de las ventanas abiertas, saltan, trepan y viajan con ellas. Para esto la app solo lee su posición y tamaño.
- **Imitación**: escanea cajas (SAP), programa, rellena hojas, escribe, lee el correo, ve vídeos, baila, asiste a reuniones, dibuja o lee según el programa que tengas delante, y duerme si te ausentas. Usa el nombre del programa y, en navegadores, el título de la pestaña (se puede desactivar). No lee el contenido ni las teclas, y no guarda ni envía nada. Los programas reconocidos están en `src/activity.js`.
- **Casa**: `Ctrl+Alt+B`, el menú de la mascota o la bandeja las mandan a casa (ocultas) o las llaman.

## Desarrollo (Node.js 22 o posterior)
- `npm install` y `npm start`: abrir la app
- `npm test`: pruebas
- `npm run dist`: crear `dist/Bichitos-2.2.0.exe`

## Código
- `main.js`: ventanas, bandeja, guardado
- `src/core.js`: reglas (experiencia, tareas, recordatorios)
- `modelos/esculpir.py`: esculpe las piezas con Blender 5.3 y crea `assets/modelos.glb` (`blender -b -P modelos/esculpir.py`)
- `src3d/index.js`: montaje, colores y animación 3D (se compila en `src/pet3d.js` con `npm run build`)
- `src/windows.js`, `src/platforms.js`: lectura de ventanas y cálculo de repisas
- `src/creature.js`: dibujo plano de reserva, si no hay 3D
- `src/overlay.*`: mascotas en el escritorio
- `src/panel.*`: ventana principal
