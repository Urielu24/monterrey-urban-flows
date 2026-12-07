function iniciarPanelCentralidad(centralidades) {
 const panel = document.getElementById('centrality-info');
 const catalogo = new Map(centralidades.features.map(f=>[String(f.properties.id_iso),f.properties]));
 const fmt = (n,d=0)=> n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('es-MX',{maximumFractionDigits:d});
 const set = (id,v)=>document.getElementById(id).textContent=v;
 let anterior='all', cerrado=false;
 document.getElementById('close-centrality').onclick=()=>{panel.hidden=true;cerrado=true;};
 function actualizar(id, registros) {
  if(id!==anterior){cerrado=false;anterior=id;}
  const p=catalogo.get(id); if(!p){panel.hidden=true;return;}
  panel.hidden=cerrado;
  set('centrality-ranking','CENTRALIDAD · TOP '+String(p.ranking_web).padStart(2,'0'));
  set('centrality-name',p.nombre);set('centrality-municipality',p.municipio);
  set('centrality-note',p.nota_metodologica || '');
  const box=document.getElementById('centrality-metrics');box.replaceChildren();
  function heading(t){const h=document.createElement('h3');h.textContent=t;box.append(h);}
  function metric(k,v){const row=document.createElement('div');row.className='centrality-metric';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=k;b.textContent=v;row.append(a,b);box.append(row);}
  heading('Total de la centralidad');metric('Factor de expansión',fmt(p.peso_atraido));metric('Peso metropolitano',fmt(p.pct_metropolitano,2)+'%');metric('Registros OD',fmt(p.od_atraidos));metric('Municipios de origen',fmt(p.municipios_origen));metric('Distancia media',fmt(p.dist_media_km,2)+' km');
  if(p.tipo_delimitacion==='isocrona')metric('Superficie potencial',fmt(p.superficie_km2,2)+' km²');
  heading('Con filtros activos');let w=0,wd=0,dist=0;const origen=new Map();
  for(const f of registros){const a=f.properties,n=Number(a.peso)||0;w+=n;if(a.distancia_km!=null&&Number.isFinite(Number(a.distancia_km))){wd+=n;dist+=n*Number(a.distancia_km);}origen.set(a.mun_origen,(origen.get(a.mun_origen)||0)+n);}
  metric('Factor de expansión',fmt(w));metric('Registros OD',fmt(registros.length));metric('Distancia media',wd?fmt(dist/wd,2)+' km':'—');
  heading('Principales municipios de origen');for(const [m,n] of [...origen].sort((a,b)=>b[1]-a[1]).slice(0,3))metric(m, w?fmt(n/w*100,1)+'%':'—');
 }
 return {actualizar};
}
