/* =========================================
   MONTERREY URBAN FLOWS
   REPRESENTACION DE ACCESIBILIDAD PEATONAL
========================================= */

function iniciarIsocronas(
    map,
    bandas,
    centralidades
) {

    const CONFIG = {

        opacidadMaxima: 0.50,

        opacidadMinima: 0.05,

        suavizado: 10,

        rankingMaximo: 25,

        colores: {

            5: "#FFF1AC",

            10: "#74D9AD",

            15: "#207DA6"

        }

    };


    // 1. JERARQUIA DE CENTRALIDADES

    const ranking = new Map(

        centralidades.features.map(f => [

            Number(f.properties.id_iso),

            Number(f.properties.ranking_web)

        ])

    );


    function obtenerOpacidad(id) {

        const posicion = ranking.get(
            Number(id)
        ) || 25;

        return CONFIG.opacidadMaxima -

            (

                CONFIG.opacidadMaxima -

                CONFIG.opacidadMinima

            ) *

            (

                (posicion - 1) /

                (CONFIG.rankingMaximo - 1)

            );

    }


    // 2. CREAR LIENZO DE REPRESENTACION

    const canvas = document.createElement(
        "canvas"
    );

    canvas.id = "isochrone-canvas";

    canvas.style.position = "absolute";

    canvas.style.inset = "0";

    canvas.style.pointerEvents = "none";

    map.getCanvasContainer()
        .appendChild(canvas);

    const ctx = canvas.getContext("2d");


    // LIENZO AUXILIAR

    const auxiliar = document.createElement(
        "canvas"
    );

    const aux = auxiliar.getContext("2d");


    // 3. AGRUPAR BANDAS POR CENTRALIDAD

    const grupos = new Map();

    bandas.features.forEach(feature => {

        const id = Number(
            feature.properties.id_iso
        );

        // EXCLUIR AEROPUERTO

        if (id === 2) return;

        if (!grupos.has(id)) {

            grupos.set(id, []);

        }

        grupos.get(id).push(feature);

    });


    // 4. CONSTRUIR GEOMETRIAS PROYECTADAS

    function agregarGeometria(
        path,
        geometria
    ) {

        if (!geometria) return;

        const poligonos =

            geometria.type === "Polygon"

            ? [geometria.coordinates]

            : geometria.type === "MultiPolygon"

            ? geometria.coordinates

            : [];

        poligonos.forEach(poligono => {

            poligono.forEach(anillo => {

                anillo.forEach((coord, i) => {

                    const p = map.project(coord);

                    if (i === 0) {

                        path.moveTo(p.x, p.y);

                    } else {

                        path.lineTo(p.x, p.y);

                    }

                });

                path.closePath();

            });

        });

    }


    // 5. RENDERIZAR CENTRALIDADES

    function dibujar() {

        const control = document.getElementById(
            "toggle-isocronas"
        );

        const selector = document.getElementById(
            "filter-centralidad"
        );

        const seleccion = selector?.value || "all";

        const visible = control?.checked ?? true;

        const ancho = map.getCanvas().clientWidth;

        const alto = map.getCanvas().clientHeight;

        if (!ancho || !alto) return;

        const dpr = window.devicePixelRatio || 1;

        const w = Math.round(ancho * dpr);

        const h = Math.round(alto * dpr);


        // AJUSTAR RESOLUCION

        if (

            canvas.width !== w ||

            canvas.height !== h

        ) {

            canvas.width = w;

            canvas.height = h;

            auxiliar.width = w;

            auxiliar.height = h;

        }

        canvas.style.width = ancho + "px";

        canvas.style.height = alto + "px";

        ctx.setTransform(1, 0, 0, 1, 0, 0);

        ctx.clearRect(0, 0, w, h);

        if (!visible) return;


        // DIBUJAR PRIMERO LAS CENTRALIDADES
        // DE MENOR JERARQUIA

        const orden = [...grupos.entries()]

            .sort((a, b) =>

                (ranking.get(b[0]) || 25) -

                (ranking.get(a[0]) || 25)

            );


        orden.forEach(([id, features]) => {

            if (

                seleccion !== "all" &&

                Number(seleccion) !== id

            ) return;


            // LIMPIAR LIENZO AUXILIAR

            aux.setTransform(
                1, 0, 0, 1, 0, 0
            );

            aux.clearRect(0, 0, w, h);

            aux.setTransform(
                dpr, 0, 0, dpr, 0, 0
            );


            // CONSTRUIR MASCARA TERRITORIAL

            const mascara = new Path2D();


            // BANDAS DE 15, 10 Y 5 MINUTOS

            const ordenBandas = [...features]

                .sort((a, b) =>

                    Number(b.properties.min_hasta) -

                    Number(a.properties.min_hasta)

                );


            ordenBandas.forEach(feature => {

                const tiempo = Number(

                    feature.properties.min_hasta

                );

                const path = new Path2D();

                agregarGeometria(

                    path,

                    feature.geometry

                );

                mascara.addPath(path);

                aux.fillStyle =

                    CONFIG.colores[tiempo] ||

                    CONFIG.colores[15];

                aux.fill(path, "evenodd");

            });


            // APLICAR OPACIDAD JERARQUICA

            const opacidad =

                seleccion === "all"

                ? obtenerOpacidad(id)

                : CONFIG.opacidadMaxima;


            // SUAVIZADO CON RECORTE GEOGRAFICO

            ctx.save();

            ctx.setTransform(
                dpr, 0, 0, dpr, 0, 0
            );

            ctx.clip(mascara, "evenodd");

            ctx.globalAlpha = opacidad;

            ctx.setTransform(
                1, 0, 0, 1, 0, 0
            );

            ctx.filter =

                "blur(" +

                CONFIG.suavizado * dpr +

                "px)";

            ctx.drawImage(auxiliar, 0, 0);

            ctx.restore();

        });

    }


    // 6. OPTIMIZAR ACTUALIZACIONES

    let pendiente = false;

    function solicitarDibujo() {

        if (pendiente) return;

        pendiente = true;

        requestAnimationFrame(() => {

            pendiente = false;

            dibujar();

        });

    }


    // 7. EVENTOS CARTOGRAFICOS

    map.on("move", solicitarDibujo);

    map.on("moveend", solicitarDibujo);

    map.on("resize", solicitarDibujo);


    // 8. EVENTOS DE INTERFAZ

    document.getElementById(
        "toggle-isocronas"
    )?.addEventListener(

        "change",

        solicitarDibujo

    );

    document.getElementById(
        "filter-centralidad"
    )?.addEventListener(

        "change",

        solicitarDibujo

    );

    document.getElementById(
        "reset-filters"
    )?.addEventListener(

        "click",

        solicitarDibujo

    );


    // 9. OCULTAR RELLENO ORIGINAL

    if (map.getLayer("isocronas-bandas")) {

        map.setPaintProperty(

            "isocronas-bandas",

            "fill-opacity",

            0

        );

    }


    // 10. PRIMERA REPRESENTACION

    solicitarDibujo();

    console.log(

        "ISOCRONAS INICIALIZADAS",

        {

            centralidades: grupos.size,

            bandas: bandas.features.length,

            opacidadMaxima: "50%",

            opacidadMinima: "5%",

            suavizado: CONFIG.suavizado

        }

    );

    return {

        actualizar: solicitarDibujo,

        obtenerOpacidad

    };

}
