const CONFIG_CURVAS = {
    curvatura: 0.25,
    segmentos: 40
};

function generarCurvasOD(geojson) {

    let generadas = 0;
    let conservadas = 0;

    const features = geojson.features.map(feature => {

        const geometria = feature.geometry;

        if (!geometria || geometria.type !== "LineString") {
            conservadas++;
            return feature;
        }

        const coords = geometria.coordinates;

        if (coords.length < 2) {
            conservadas++;
            return feature;
        }

        const x1 = Number(coords[0][0]);
        const y1 = Number(coords[0][1]);

        const x2 = Number(coords[coords.length - 1][0]);
        const y2 = Number(coords[coords.length - 1][1]);

        if (![x1, y1, x2, y2].every(Number.isFinite)) {
            conservadas++;
            return feature;
        }

        const dx = x2 - x1;
        const dy = y2 - y1;

        const k = CONFIG_CURVAS.curvatura;

        const cx = (x1 + x2) / 2 - dy * k;
        const cy = (y1 + y2) / 2 + dx * k;

        const coordenadas = [];

        for (let i = 0; i <= CONFIG_CURVAS.segmentos; i++) {

            const t = i / CONFIG_CURVAS.segmentos;
            const u = 1 - t;

            const x = u * u * x1 +
                      2 * u * t * cx +
                      t * t * x2;

            const y = u * u * y1 +
                      2 * u * t * cy +
                      t * t * y2;

            coordenadas.push([x, y]);

        }

        generadas++;

        return {
            ...feature,
            geometry: {
                type: "LineString",
                coordinates: coordenadas
            }
        };

    });

    console.log("CONTROL DE CURVAS OD", {
        originales: geojson.features.length,
        curvas_generadas: generadas,
        geometrias_conservadas: conservadas,
        total: features.length
    });

    return {
        type: "FeatureCollection",
        features: features
    };

}
