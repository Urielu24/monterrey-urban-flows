const map = new maplibregl.Map({

    container: "map",

    style:
        "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",

    center: [-100.3161, 25.6866],

    zoom: 10,

    pitch: 0,

    bearing: 0,

    minZoom: 7,

    maxZoom: 18

});


map.addControl(

    new maplibregl.NavigationControl(),

    "top-right"

);

map.addControl(

    new maplibregl.FullscreenControl({

        container: document.documentElement

    }),

    "top-right"

);

map.addControl(

    new maplibregl.ScaleControl({

        maxWidth: 100,

        unit: "metric"

    }),

    "bottom-right"

);


// CARGAR ARCHIVOS

async function cargarGeoJSON(archivo) {

    const respuesta = await fetch(

        "./data/" + archivo

    );

    if (!respuesta.ok) {

        throw new Error(

            "No se pudo cargar: " + archivo

        );

    }

    return respuesta.json();

}


// CONTROLES DE VISIBILIDAD

function conectarControl(control, capas) {

    const elemento = document.getElementById(
        control
    );

    if (!elemento) return;

    elemento.disabled = false;

    function actualizar() {

        capas.forEach(capa => {

            if (map.getLayer(capa)) {

                map.setLayoutProperty(

                    capa,

                    "visibility",

                    elemento.checked
                        ? "visible"
                        : "none"

                );

            }

        });

    }

    elemento.addEventListener(

        "change",

        actualizar

    );

    actualizar();

}


// INICIALIZACION

map.on("load", async () => {

    try {

const [
    municipios,
    colonias,
    lineasOriginales,
    puntos,
    centralidades,
    bandas
] = await Promise.all([

    cargarGeoJSON("municipios.geojson"),
    cargarGeoJSON("colonias.geojson"),
    cargarGeoJSON("od_lineas.geojson"),
    cargarGeoJSON("od_puntos.geojson"),
    cargarGeoJSON("centralidades.geojson"),
    cargarGeoJSON("isocronas_bandas.geojson")

]);

const lineas = generarCurvasOD(lineasOriginales);

console.log("CURVAS OD GENERADAS", {

    originales: lineasOriginales.features.length,

    curvas: lineas.features.length

});
        // FUENTES GEOGRAFICAS

        const fuentes = {

            "municipios": municipios,

            "colonias": colonias,

            "od-lineas": lineas,

            "centralidades": centralidades,

            "isocronas-bandas": bandas

        };

        Object.entries(fuentes)

            .forEach(([id, datos]) => {

                map.addSource(id, {

                    type: "geojson",

                    data: datos

                });

            });


        // CONSERVAR ETIQUETAS DEL MAPA BASE

        const primeraEtiqueta =

            map.getStyle().layers.find(

                capa => capa.type === "symbol"

            )?.id;

        function agregarCapa(capa) {

            map.addLayer(

                capa,

                primeraEtiqueta

            );

        }


        // MUNICIPIOS

        agregarCapa({

            id: "municipios-relleno",

            type: "fill",

            source: "municipios",

            paint: {

                "fill-color": "#40566b",

                "fill-opacity": 0.035

            }

        });

        agregarCapa({

            id: "municipios-limites",

            type: "line",

            source: "municipios",

            paint: {

                "line-color": "#a4b2bf",

                "line-width": 1.2,

                "line-opacity": 0.25

            }

        });


        // COLONIAS

        agregarCapa({

            id: "colonias-limites",

            type: "line",

            source: "colonias",

            paint: {

                "line-color": "#8c9cac",

                "line-opacity": 0.35,

                "line-width": [

                    "interpolate",

                    ["linear"],

                    ["zoom"],

                    9, 0.2,

                    12, 0.6,

                    16, 1

                ]

            }

        });


        // BANDAS DE ACCESIBILIDAD

        agregarCapa({

            id: "isocronas-bandas",

            type: "fill",

            source: "isocronas-bandas",

            paint: {

                "fill-color": [

                    "match",

                    ["get", "min_hasta"],

                    5, "#FFF1AC",

                    10, "#74D9AD",

                    15, "#207DA6",

                    "#207DA6"

                ],

                "fill-opacity": 0.50,

                "fill-antialias": true

            }

        });


        // AEROPUERTO

        agregarCapa({

            id: "aeropuerto-contorno",

            type: "line",

            source: "centralidades",

            filter: [

                "==",

                ["get", "tipo_delimitacion"],

                "territorial"

            ],

            paint: {

                "line-color": "#E5BD83",

                "line-width": 2,

                "line-opacity": 0.90,

                "line-dasharray": [1, 2.5]

            }

        });


        // FLUJOS ORIGEN DESTINO

        agregarCapa({

            id: "flujos-od",

            type: "line",

            source: "od-lineas",

            paint: {

                "line-color": "#5FD8ED",

                "line-opacity": 0.30,

                "line-width": [

                    "interpolate",

                    ["linear"],

                    ["get", "peso"],

                    0, 0.3,

                    1000, 0.8,

                    3000, 1.5

                ]

            }

        });


        // REGISTROS COINCIDENTES
        // No se crea ninguna capa visual.
        // Se conservan para las estadisticas.


        // CONTROLES DE CAPAS

        conectarControl(

            "toggle-municipios",

            [

                "municipios-relleno",

                "municipios-limites"

            ]

        );

        conectarControl(

            "toggle-colonias",

            ["colonias-limites"]

        );

        conectarControl(

            "toggle-lineas",

            ["flujos-od"]

        );

        conectarControl(

            "toggle-isocronas",

            ["isocronas-bandas"]

        );

        conectarControl(

            "toggle-aeropuerto",

            ["aeropuerto-contorno"]

        );


        // INICIAR FILTROS

window.isocronas = iniciarIsocronas(
    map, bandas, centralidades
);

window.animacionOD = iniciarAnimacionOD(
    map, lineas
);

window.panelCentralidad = iniciarPanelCentralidad(centralidades);
iniciarFiltros(
    map, lineas, puntos, centralidades
);
iniciarTema(map);
        document.getElementById(
            "estado"
        ).textContent = "Datos cargados";


        console.log(

            "MONTERREY URBAN FLOWS",

            {

                lineas: lineas.features.length,

                puntos: puntos.features.length,

                centralidades:
                    centralidades.features.length,

                bandas:
                    bandas.features.length

            }

        );

    } catch (error) {

        console.error(error);

        document.getElementById(
            "estado"
        ).textContent =

            "Error: " + error.message;

    }

});
