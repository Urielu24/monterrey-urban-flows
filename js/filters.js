const MOTIVOS_VIAJE = {"1": "Trabajo", "2": "Escuela", "3": "Compras", "4": "Médico, hospital", "5": "Diversión", "6": "Acompañar o llevar a alguien", "7": "Banco, pago de servicios", "8": "Visita", "9": "Trámite", "10": "Iglesia", "11": "Ejercicio", "12": "Buscar trabajo", "13": "Estética", "9999": "No contesta"};
// DICCIONARIO DE MODOS DE TRANSPORTE
// Fuente: Cómo Vamos Nuevo León
// Variable original: TIP TRANS

const MODOS_TRANSPORTE = {

    "1": "Pie/camina/en silla de ruedas",
    "2": "Camión, microbús",
    "3": "Taxi",
    "4": "Uber u otra aplicación móvil similar",
    "5": "Motocicleta",
    "6": "Bicicleta",
    "7": "Scooter/Patín eléctrico",
    "8": "Metro",
    "9": "Automóvil/acompañante de automóvil",
    "10": "Transmetro/Ecovía",
    "11": "Transporte escolar",
    "12": "Transporte de trabajo",
    "13": "Autobús privado (tipo Senda)",
    "14": "Ambulancia",
    "15": "Avión",
    "8888": "Sin respuesta",
    "9999": "Sin registro"

};

function iniciarFiltros(
    map,
    lineas,
    puntos,
    centralidades
) {

    const registros = [
        ...lineas.features,
        ...puntos.features
    ];

    const municipio = document.getElementById(
        "filter-municipio"
    );

    const centralidad = document.getElementById(
        "filter-centralidad"
    );

    const modo = document.getElementById(
        "filter-modo"
    );

    const motivo = document.getElementById("filter-motivo");
    const minimo = document.getElementById(
        "time-min"
    );

    const maximo = document.getElementById(
        "time-max"
    );

    const etiqueta = document.getElementById(
        "travel-time-label"
    );

    let tiempoActivo = false;

    // VALIDACION DE TIEMPOS

    function tiempoValido(valor) {

        return valor !== null &&
            valor !== undefined &&
            String(valor).trim() !== "" &&
            Number.isFinite(Number(valor)) &&
            Number(valor) >= 0;

    }

    const tiempos = registros
        .map(f => f.properties.tiempo_min)
        .filter(tiempoValido)
        .map(Number);

    const limite = Math.max(
        90,
        Math.ceil(Math.max(0, ...tiempos))
    );

    minimo.max = limite;
    maximo.max = limite;

    minimo.value = 0;
    maximo.value = limite;


    // OPCIONES DE FILTRADO

    function agregarOpcion(select, valor, texto) {

        const opcion = document.createElement(
            "option"
        );

        opcion.value = valor;
        opcion.textContent = texto;

        select.appendChild(opcion);

    }

    const municipios = [...new Set(

        registros
            .map(f => f.properties.mun_origen)
            .filter(Boolean)

    )].sort((a, b) => a.localeCompare(b, "es"));

    municipios.forEach(nombre => {

        agregarOpcion(
            municipio,
            nombre,
            nombre
        );

    });


    // CENTRALIDADES

    [...centralidades.features]

        .sort((a, b) =>

            a.properties.ranking_web -
            b.properties.ranking_web

        )

        .forEach(f => {

            const p = f.properties;

            agregarOpcion(

                centralidad,

                p.id_iso,

                String(p.ranking_web)
                    .padStart(2, "0") +
                    " · " + p.nombre

            );

        });


    // MODOS DE TRANSPORTE

    const modos = [...new Set(

        registros

            .map(f => f.properties.modo)

            .filter(v =>
                v !== null &&
                v !== undefined &&
                String(v).trim() !== ""
            )

            .map(String)

    )].sort((a, b) =>

        a.localeCompare(
            b, "es", {numeric: true}
        )

    );

    modos.forEach(codigo => {

        agregarOpcion(

            modo,

            codigo,

            MODOS_TRANSPORTE[String(codigo)] || 
            "Código " + codigo

        );

    });


    const motivos = [...new Set(registros.map(f => String(f.properties.motivo ?? "9999")))].sort((a,b)=>Number(a)-Number(b));
    motivos.forEach(c => agregarOpcion(motivo,c,MOTIVOS_VIAJE[c] || "Código " + c));
    motivo.disabled = false;

    // ACTIVAR CONTROLES

    municipio.disabled = false;
    centralidad.disabled = false;
    modo.disabled = false;

    document.getElementById(
        "reset-filters"
    ).disabled = false;


    // IDENTIFICADORES DE CENTRALIDADES

    function obtenerCentralidades(p) {

        let ids = p.centralidades_ids;

        if (typeof ids === "string") {

            try {

                ids = JSON.parse(ids);

            } catch {

                ids = [];

            }

        }

        return Array.isArray(ids)
            ? ids.map(Number)
            : [];

    }


    // EVALUAR REGISTROS

    function cumpleFiltros(feature) {

        const p = feature.properties;

        if (

            municipio.value !== "all" &&

            p.mun_origen !== municipio.value

        ) return false;

        if (

            centralidad.value !== "all" &&

            !obtenerCentralidades(p).includes(
                Number(centralidad.value)
            )

        ) return false;

        if (

            modo.value !== "all" &&

            String(p.modo) !== modo.value

        ) return false;

        if (motivo.value !== "all" && String(p.motivo ?? "9999") !== motivo.value) return false;

        if (tiempoActivo) {

            if (!tiempoValido(p.tiempo_min)) {

                return false;

            }

            const tiempo = Number(p.tiempo_min);

            if (

                tiempo < Number(minimo.value) ||

                tiempo > Number(maximo.value)

            ) return false;

        }

        return true;

    }


    // APLICAR FILTROS

    function aplicarFiltros() {

        const lineasFiltradas = {

            type: "FeatureCollection",

            features: lineas.features.filter(
                cumpleFiltros
            )

        };

        const puntosFiltrados =

            puntos.features.filter(
                cumpleFiltros
            );

        window.ultimosFlujosOD = lineasFiltradas;
        map.getSource("od-lineas")?.setData(lineasFiltradas);
            window.animacionOD?.setData(lineasFiltradas);

        const seleccion = [

            ...lineasFiltradas.features,

            ...puntosFiltrados

        ];

        const peso = seleccion.reduce(

            (total, f) => total +

                Number(f.properties.peso || 0),

            0

        );

        const pesoCubierto = seleccion

            .filter(f =>

                obtenerCentralidades(
                    f.properties
                ).length > 0

            )

            .reduce(

                (total, f) => total +

                    Number(f.properties.peso || 0),

                0

            );

        const cobertura = peso > 0

            ? pesoCubierto / peso * 100

            : 0;

        const idsSeleccionados = new Set(

            seleccion.flatMap(f =>

                obtenerCentralidades(
                    f.properties
                )

            )

        );

        document.getElementById(
            "total-registros"
        ).textContent =

            seleccion.length.toLocaleString(
                "es-MX"
            );

        document.getElementById(
            "total-peso"
        ).textContent =

            Math.round(peso).toLocaleString(
                "es-MX"
            );

        document.getElementById(
            "total-cobertura"
        ).textContent =

            peso > 0
                ? cobertura.toFixed(2) + "%"
                : "—";

        document.getElementById(
            "total-centralidades"
        ).textContent = idsSeleccionados.size;


        window.panelCentralidad?.actualizar(centralidad.value, seleccion);

        // COBERTURA SIN DUPLICIDADES

        let pesoPeatonal = 0;

        let pesoAeropuerto = 0;

        seleccion.forEach(f => {

            const ids = obtenerCentralidades(
                f.properties
            );

            const w = Number(
                f.properties.peso || 0
            );

            if (ids.some(id => id !== 2)) {

                pesoPeatonal += w;

            } else if (ids.includes(2)) {

                pesoAeropuerto += w;

            }

        });

        const pctPeatonal = peso > 0

            ? pesoPeatonal / peso * 100

            : 0;

        const pctAeropuerto = peso > 0

            ? pesoAeropuerto / peso * 100

            : 0;

        const pctFuera = peso > 0

            ? Math.max(
                0,
                100 - pctPeatonal - pctAeropuerto
            )

            : 0;

        document.getElementById(
            "coverage-walking"
        ).style.width = pctPeatonal + "%";

        document.getElementById(
            "coverage-airport"
        ).style.width = pctAeropuerto + "%";

        document.getElementById(
            "coverage-outside"
        ).style.width = pctFuera + "%";


        // FILTRAR SUPERFICIES DE CENTRALIDAD

        const filtroZona =

            centralidad.value === "all"

            ? null

            : [

                "==",

                ["get", "id_iso"],

                Number(centralidad.value)

            ];

        if (map.getLayer("isocronas-bandas")) map.setFilter(

            "isocronas-bandas",

            filtroZona

        );

        if (map.getLayer("aeropuerto-contorno")) map.setFilter(

            "aeropuerto-contorno",

            filtroZona

                ? [

                    "all",

                    [
                        "==",
                        ["get", "tipo_delimitacion"],
                        "territorial"
                    ],

                    filtroZona

                ]

                : [

                    "==",

                    ["get", "tipo_delimitacion"],

                    "territorial"

                ]

        );

        console.log(

            "Registros seleccionados:",

            seleccion.length,

            "Factor de expansion:",

            peso

        );

    }


    // EVENTOS

    [municipio, centralidad, modo, motivo]

        .forEach(control => {

            control.addEventListener(

                "change",

                aplicarFiltros

            );

        });


    function actualizarTiempo(origen) {

        if (

            Number(minimo.value) >

            Number(maximo.value)

        ) {

            if (origen === "min") {

                maximo.value = minimo.value;

            } else {

                minimo.value = maximo.value;

            }

        }

        tiempoActivo = true;

        etiqueta.textContent =

            minimo.value + " – " +

            maximo.value + " min";

        aplicarFiltros();

    }

    minimo.addEventListener(

        "input",

        () => actualizarTiempo("min")

    );

    maximo.addEventListener(

        "input",

        () => actualizarTiempo("max")

    );


    document.querySelectorAll(
        ".time-presets button"
    ).forEach(boton => {

        boton.addEventListener("click", () => {

            minimo.value = boton.dataset.min;

            maximo.value =

                boton.dataset.max === "all"

                ? limite

                : Math.min(
                    limite,
                    Number(boton.dataset.max)
                );

            actualizarTiempo("min");

        });

    });


    function restablecerTiempo() {

        tiempoActivo = false;

        minimo.value = 0;

        maximo.value = limite;

        etiqueta.textContent =

            "Todos los tiempos";

    }

    document.getElementById(
        "reset-time"
    ).addEventListener("click", () => {

        restablecerTiempo();

        aplicarFiltros();

    });

    document.getElementById(
        "reset-filters"
    ).addEventListener("click", () => {

        municipio.value = "all";

        centralidad.value = "all";

        modo.value = "all";
        motivo.value = "all";

        restablecerTiempo();

        aplicarFiltros();

    });

    aplicarFiltros();

}
