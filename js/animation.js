/* =========================================
   MONTERREY URBAN FLOWS
   MOTOR DE ANIMACION OD
========================================= */

function iniciarAnimacionOD(map, lineas) {

    const CONFIG = {

        factorPorParticula: 100,
        maxParticulas: 12000,

        radio: 1.5,
        color: "#A6F2FF",
        opacidad: 0.85,

        duracionMin: 4,
        duracionMax: 24,

        tiempoReferencia: 30

    };

    const canvas = document.createElement("canvas");

    canvas.id = "od-animation-canvas";

    canvas.style.cssText = `
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 3;
    `;

    map.getCanvasContainer().appendChild(canvas);

    const ctx = canvas.getContext("2d");

    const control = document.getElementById(
        "toggle-animacion"
    );

    let flujos = [];
    let catalogo = new Map();

    let ancho = 0;
    let alto = 0;
    let dpr = 1;

    let frame = null;
    let inicio = performance.now();


    // ESCALA GLOBAL DE PARTICULAS

    const pesoTotal = lineas.features.reduce(
        (suma, f) =>
            suma + Math.max(0, Number(f.properties.peso) || 0),
        0
    );

    const escala = Math.max(
        CONFIG.factorPorParticula,
        pesoTotal / CONFIG.maxParticulas
    );


    // CONSTRUIR CATALOGO DE FLUJOS

    lineas.features.forEach((feature, indice) => {

        const p = feature.properties;

        const peso = Math.max(0, Number(p.peso) || 0);

        const cantidad = peso / escala;

        const id = String(p.id_analisis ?? indice);

        const tiempo = Number(p.tiempo_min);

        const tiempoValido =
            p.tiempo_min !== null &&
            p.tiempo_min !== "" &&
            Number.isFinite(tiempo) &&
            tiempo > 0;

        const minutos = tiempoValido
            ? tiempo
            : CONFIG.tiempoReferencia;

        const duracion = Math.max(
            CONFIG.duracionMin,
            Math.min(
                CONFIG.duracionMax,
                minutos * 0.25
            )
        );

        catalogo.set(id, {

            id,
            cantidad,
            n: Math.floor(cantidad),
            resto: cantidad % 1,

            coordenadas: feature.geometry.coordinates,

            duracion,

            fase: (indice * 0.61803398875) % 1,

            proyectadas: []

        });

    });


    // DISTRIBUIR PARTICULAS RESTANTES

    const ordenados = [...catalogo.values()]
        .sort((a, b) => b.resto - a.resto);

    const objetivo = Math.min(
        CONFIG.maxParticulas,
        Math.round(pesoTotal / escala)
    );

    let restantes = objetivo - ordenados.reduce(
        (suma, f) => suma + f.n,
        0
    );

    for (
        let i = 0;
        i < ordenados.length && restantes > 0;
        i++
    ) {
        ordenados[i].n++;
        restantes--;
    }


    // DIMENSIONES DEL CANVAS

    function ajustarCanvas() {

        ancho = map.getCanvas().clientWidth;
        alto = map.getCanvas().clientHeight;

        dpr = window.devicePixelRatio || 1;

        canvas.width = Math.round(ancho * dpr);
        canvas.height = Math.round(alto * dpr);

        canvas.style.width = ancho + "px";
        canvas.style.height = alto + "px";

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    }


    // PROYECTAR GEOMETRIAS AL MAPA

    function proyectarFlujos() {

    flujos.forEach(flujo => {

        const coords = flujo.coordenadas;

        if (!Array.isArray(coords) || coords.length < 2) {

            flujo.proyectadas = [];
            return;

        }

        flujo.proyectadas = coords
            .filter(c =>
                Array.isArray(c) &&
                c.length >= 2 &&
                Number.isFinite(c[0]) &&
                Number.isFinite(c[1])
            )
            .map(c => map.project(c))
            .filter(p =>
                p &&
                Number.isFinite(p.x) &&
                Number.isFinite(p.y)
            );

    });

}


    // ACTUALIZAR DATOS SEGUN FILTROS

    function setData(geojson) {

        flujos = geojson.features
            .map(f => catalogo.get(
                String(f.properties.id_analisis)
            ))
            .filter(f => f && f.n > 0);

        proyectarFlujos();

        console.log("ANIMACION OD", {

            flujos: flujos.length,

            particulas: flujos.reduce(
                (suma, f) => suma + f.n,
                0
            )

        });

    }


    // MOTOR DE ANIMACION

    function dibujar(ahora) {

        ctx.clearRect(0, 0, ancho, alto);

        if (control && !control.checked) {

            frame = null;
            return;

        }

        const segundos = Math.max(0, (ahora - inicio) / 1000);

        ctx.fillStyle = document.documentElement.dataset.theme === "light" ? "#005C80" : CONFIG.color;
        ctx.globalAlpha = CONFIG.opacidad;

        ctx.beginPath();

        for (const flujo of flujos) {

            const coords = flujo.proyectadas;

            if (coords.length < 2) continue;

            const segmentos = coords.length - 1;

            for (let j = 0; j < flujo.n; j++) {

                const t = (

                    segundos / flujo.duracion +

                    j / flujo.n +

                    flujo.fase

                ) % 1;
if (!Number.isFinite(t) || t < 0 || t >= 1) continue;
                const posicion = t * segmentos;

                const indice = Math.min(
                    Math.floor(posicion),
                    segmentos - 1
                );

                const fraccion = posicion - indice;

                const a = coords[indice];
const b = coords[indice + 1];

// Validar coordenadas proyectadas
if (!a || !b) continue;

if (
    !Number.isFinite(a.x) ||
    !Number.isFinite(a.y) ||
    !Number.isFinite(b.x) ||
    !Number.isFinite(b.y)
) continue;

const x = a.x + (b.x - a.x) * fraccion;
const y = a.y + (b.y - a.y) * fraccion;

                if (
                    x < -5 || x > ancho + 5 ||
                    y < -5 || y > alto + 5
                ) continue;

                ctx.moveTo(x + CONFIG.radio, y);

                ctx.arc(
                    x,
                    y,
                    CONFIG.radio,
                    0,
                    Math.PI * 2
                );

            }

        }

        ctx.fill();

        ctx.globalAlpha = 1;

        frame = requestAnimationFrame(dibujar);

    }


    // ENCENDER Y APAGAR ANIMACION

    function actualizarVisibilidad() {

        if (!control || control.checked) {

            if (frame === null) {

                frame = requestAnimationFrame(dibujar);

            }

        } else {

            if (frame !== null) {

                cancelAnimationFrame(frame);

            }

            frame = null;

            ctx.clearRect(0, 0, ancho, alto);

        }

    }


    // EVENTOS DEL MAPA

    map.on("move", proyectarFlujos);

    map.on("resize", () => {

        ajustarCanvas();
        proyectarFlujos();

    });


    if (control) {

        control.disabled = false;

        control.addEventListener(
            "change",
            actualizarVisibilidad
        );

    }


    // INICIALIZACION

    ajustarCanvas();

    setData(lineas);

    actualizarVisibilidad();


    return {

        setData,
        actualizarVisibilidad

    };

}
