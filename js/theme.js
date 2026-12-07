document.getElementById('method-open').onclick = () => document.getElementById('method-dialog').showModal();

function iniciarTema(map) {
    const button = document.getElementById('theme-toggle');
    const estado = document.getElementById('estado');
    const urls = {
        dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
        light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
    };
    const ids = ['municipios','colonias','od-lineas','centralidades','isocronas-bandas'];
    const layerIds = ['municipios-relleno','municipios-limites','colonias-limites','isocronas-bandas','aeropuerto-contorno','flujos-od'];
    let theme = 'dark', busy = false;
    const clone = x => JSON.parse(JSON.stringify(x));
    button.disabled = false;

    // No depender del evento style.load, que no es fiable entre versiones.
    function esperarEstilo() {
        return new Promise((resolve, reject) => {
            const start = performance.now();
            function comprobar() {
                if (map.isStyleLoaded() && ids.every(id => map.getSource(id)) && layerIds.every(id => map.getLayer(id))) return resolve();
                if (performance.now() - start > 25000) return reject(new Error('Tiempo de espera del estilo agotado'));
                setTimeout(comprobar, 100);
            }
            comprobar();
        });
    }
    function resolverURL(value, url) {
        // Conservar las plantillas {z}, {x}, {y}, {fontstack}, etc.
        return new URL(value, url).href.replace(/%7B/gi, '{').replace(/%7D/gi, '}');
    }
    button.onclick = async () => {
        if (busy) return;
        busy = true;
        const next = theme === 'dark' ? 'light' : 'dark';
        const controls = [...document.querySelectorAll('#filters select,#filters button,#filters input,#layer-control input')].filter(c => c !== button);
        const states = controls.map(c => c.disabled);
        button.disabled = true;
        controls.forEach(c => c.disabled = true);
        let old, changed = false;
        try {
            estado.textContent = 'Cambiando fondo…';
            old = clone(map.getStyle());
            if (window.ultimosFlujosOD) old.sources['od-lineas'].data = clone(window.ultimosFlujosOD);
            const response = await fetch(urls[next], {signal: AbortSignal.timeout(15000)});
            if (!response.ok) throw new Error('Mapa base no disponible');
            const base = await response.json();
            const url = response.url || urls[next];
            for (const k of ['sprite','glyphs']) if (typeof base[k] === 'string') base[k] = resolverURL(base[k], url);
            if (Array.isArray(base.sprite)) base.sprite.forEach(s => {s.url = resolverURL(s.url, url);});
            for (const source of Object.values(base.sources)) {
                if (typeof source.url === 'string') source.url = resolverURL(source.url, url);
                if (Array.isArray(source.tiles)) source.tiles = source.tiles.map(t => resolverURL(t, url));
            }
            for (const id of ids) base.sources[id] = clone(old.sources[id]);
            const custom = layerIds.map(id => clone(old.layers.find(l => l.id === id)));
            const colors = next === 'light' ? ['#64748b','#64748b','#A66D25','#087F9A'] : ['#a4b2bf','#8c9cac','#E5BD83','#5FD8ED'];
            ['municipios-limites','colonias-limites','aeropuerto-contorno','flujos-od'].forEach((id,i) => custom.find(l => l.id === id).paint['line-color'] = colors[i]);
            const at = base.layers.findIndex(l => l.type === 'symbol');
            base.layers.splice(at < 0 ? base.layers.length : at, 0, ...custom);
            changed = true;
            map.setStyle(base, {diff:false});
            await esperarEstilo();
            theme = next;
            document.documentElement.dataset.theme = theme;
            button.setAttribute('aria-pressed', String(theme === 'light'));
            button.textContent = theme === 'light' ? '☾ Fondo oscuro' : '☀ Fondo claro';
            window.isocronas?.actualizar();
            estado.textContent = 'Datos cargados';
        } catch (error) {
            console.error('Cambio de fondo:', error);
            if (changed && old) {
                try { map.setStyle(old, {diff:false}); await esperarEstilo(); window.isocronas?.actualizar(); }
                catch (rollback) { console.error('Restauración:', rollback); }
            }
            estado.textContent = 'No se pudo cambiar el fondo';
        } finally {
            controls.forEach((c,i) => c.disabled = states[i]);
            button.disabled = false;
            busy = false;
        }
    };
}
