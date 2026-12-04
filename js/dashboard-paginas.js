// ===== dashboard web: páginas Tiempo, Modalidad, Municipios, Comparativo y Estupefacientes =====
// Se carga después de dashboard.js: usa sus filtros y ayudas, y los datos de app.js y mejoras.js.
(function(){
const api=window.INDECOL_DASH;
if(!api)return;
const{$,tip,casosDe,comparacion,sumar,topeEje,flecha,sentidoDe,ultimoAnio,lectura}=api;
const sinSigno=valor=>textoVariacion(valor).replace(/^[+−]/,"");

// ----- piezas comunes -----
const vacio=texto=>`<div class="data-empty">${texto}</div>`;
const mesLargo=mes=>MESES_COMPLETOS[mes-1];
// el último mes con datos del último año (y lo que venga después) todavía no está completo
const mesIncompleto=(year,mes)=>anioParcial(year)&&mes>COMPARATIVOS.months;
const mesesComparados=()=>`ene–${monthsData[COMPARATIVOS.months-1].toLowerCase()}`;

// franja de cifras grandes de cada página: [rótulo, valor, nota, clase]
function cifras(id,lista){
 $(id).innerHTML=lista.map(([rotulo,valor,nota="",clase=""])=>
  `<li class="${clase}${String(valor).length>17?" largo":""}"><span>${rotulo}</span><strong title="${htmlSeguro(valor)}">${htmlSeguro(valor)}</strong><small>${htmlSeguro(nota)}</small></li>`).join("");
}
// lista ordenada con barra; cada elemento: {name, value, texto, aviso}
function ranking(items,{apagarOtros=false}={}){
 if(!items.length)return vacio("No hay casos en esta selección.");
 const mayor=Math.max(...items.map(item=>item.value))||1;
 return`<ol class="dw-barras">${items.map((item,i)=>`<li class="${apagarOtros&&item.name==="Otros"?"apagada":""}" style="--i:${i}" tabindex="0" data-tip="${tip(item.aviso||item.texto,item.name)}">
  <u aria-hidden="true">${i+1}</u><span>${htmlSeguro(item.name)}</span><b>${item.texto}</b><i><em style="width:${Math.max(1,item.value/mayor*100)}%"></em></i></li>`).join("")}</ol>`;
}
// columnas con eje; cada elemento: {rotulo, value, aviso, clases, etiqueta, boton}
function columnas(items){
 const mayor=Math.max(0,...items.map(item=>item.value));
 if(!mayor)return vacio("No hay casos en esta selección.");
 const tope=topeEje(mayor);
 return`<div class="dw-columnas">
  <div class="dw-eje" aria-hidden="true">${[1,.75,.5,.25,0].map(parte=>`<span style="bottom:${parte*100}%">${fmtData(tope*parte)}</span>`).join("")}</div>
  <ol>${items.map((item,i)=>`<li class="${item.clases||""}" style="--i:${i}" tabindex="0" ${item.boton||""} data-tip="${tip(item.aviso,item.titulo||item.rotulo)}" aria-label="${htmlSeguro(`${item.titulo||item.rotulo}: ${item.aviso}`)}">
   <div><i style="height:${item.value/tope*100}%">${item.etiqueta?`<b>${fmtData(item.value)}</b>`:""}</i></div><span>${item.rotulo}</span></li>`).join("")}</ol>
 </div>`;
}
const COLORES=["#1F66B0","#B97509","#12906F"];
function rosca(partes,total){
 let inicio=0;
 const mayor=partes.reduce((a,b)=>b.value>a.value?b:a);
 const arcos=partes.map((item,i)=>({...item,color:COLORES[i%3]})).filter(item=>item.value).map(item=>{
  const largo=item.value/total*100,desde=inicio;inicio+=largo;
  return`<circle cx="60" cy="60" r="46" pathLength="100" tabindex="0" style="stroke:${item.color};--largo:${Math.max(.6,largo-1.2)};--desde:${-desde}" data-tip="${tip(`${fmtData(item.value)} casos · ${porcentaje(item.value,total)}`,item.name)}" aria-label="${htmlSeguro(`${item.name}: ${porcentaje(item.value,total)}`)}"/>`;
 }).join("");
 return`<div class="dw-dim"><div class="dw-rosca"><svg viewBox="0 0 120 120">${arcos}</svg><span><b>${porcentaje(mayor.value,total)}</b>${mayor.name}</span></div>
  <ul class="dw-leyenda">${partes.map((item,i)=>`<li><i style="background:${COLORES[i%3]}"></i>${item.name}<b>${porcentaje(item.value,total)}</b></li>`).join("")}</ul></div>`;
}
// el detalle por delito se descarga la primera vez que una página lo necesita
function conPerfiles(sel,destinos,dibujar){
 if(api.hayDetalle(sel)){dibujar();return}
 destinos.forEach(id=>$(id).innerHTML=vacio("Cargando el detalle…"));
 api.pedirDetalle(sel).then(completos=>{
  if(completos)api.pintar();
  else destinos.forEach(id=>$(id).innerHTML=vacio("No se pudo cargar el detalle. Revisa tu conexión y cambia un filtro para reintentar."));
 });
}
// casos de los delitos elegidos para cada valor de un detalle (zona, sitio, arma, día…)
function detalle(sel,dimension){
 const valores=api.valoresDetalle(sel,dimension);
 const total=casosDe(sel.crimes,sel.depto,sel.years),conDato=sumar([...valores.values()],valor=>valor);
 const items=[...valores].map(([name,value])=>({name,value}));
 return{total,conDato,items,suficiente:total>0&&conDato/total>=COBERTURA_MINIMA};
}

// =================== Tiempo ===================
const mesesDe=new Map();
function casosDelMes(crime,year,mes){
 let mapa=mesesDe.get(crime.id);
 if(!mapa){
  mapa=new Map();
  crime.years.forEach(anio=>(anio.months||[]).forEach(item=>mapa.set(anio.year*100+item.month,casos(item))));
  mesesDe.set(crime.id,mapa);
 }
 return mapa.get(year*100+mes)||0;
}
// con un departamento, los meses salen de su archivo; sin él, del catálogo de todo el país
function serieMensual(sel,years){
 const casosMes=(year,mes)=>sel.depto?api.casosMesDepto(sel,year,mes)||0:sumar(sel.crimes,crime=>casosDelMes(crime,year,mes));
 return years.flatMap(year=>coberturaAnual.get(year).monthsAvailable.map(mes=>
  ({year,mes,value:casosMes(year,mes),incompleto:mesIncompleto(year,mes)})));
}
const nombreMes=punto=>`${mesLargo(punto.mes)[0].toUpperCase()}${mesLargo(punto.mes).slice(1)} de ${punto.year}`;
function linea(puntos){
 const mayor=Math.max(0,...puntos.map(item=>item.value));
 if(!mayor)return vacio("No hay casos en esta selección.");
 const tope=topeEje(mayor),n=puntos.length;
 const xy=puntos.map((item,i)=>[((i+.5)/n*1000).toFixed(1),(100-item.value/tope*100).toFixed(2)]);
 const trazo=lista=>lista.map((p,i)=>`${i?"L":"M"}${p[0]} ${p[1]}`).join("");
 const corte=puntos.findIndex(item=>item.incompleto),llenos=corte<0?xy:xy.slice(0,corte);
 const pico=puntos.findIndex(item=>item.value===mayor),unAnio=puntos[0].year===puntos.at(-1).year;
 const marcas=unAnio?puntos.map(item=>monthsData[item.mes-1]):[...new Set(puntos.map(item=>item.year))];
 return`<div class="dwl">
  <div class="dw-eje" aria-hidden="true">${[1,.75,.5,.25,0].map(parte=>`<span style="bottom:${parte*100}%">${fmtData(tope*parte)}</span>`).join("")}</div>
  <div class="dwl-area">
   <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="dwl-relleno" d="${llenos.length?`${trazo(llenos)}L${llenos.at(-1)[0]} 100L${llenos[0][0]} 100Z`:""}"/>
    <path class="dwl-linea" d="${trazo(llenos)}"/>
    ${corte<0?"":`<path class="dwl-linea corte" d="${trazo(xy.slice(Math.max(0,corte-1)))}"/>`}
   </svg>
   <ol>${puntos.map((item,i)=>{
    const texto=`${fmtData(item.value)} casos${item.incompleto?" · mes incompleto":""}`;
    return`<li class="${[i===pico?"pico":"",item.incompleto?"incompleto":""].join(" ").trim()}" tabindex="0" data-tip="${tip(texto,nombreMes(item))}" aria-label="${htmlSeguro(`${nombreMes(item)}: ${texto}`)}"><i style="bottom:${item.value/tope*100}%">${i===pico?`<b>${fmtData(item.value)}</b>`:""}</i></li>`;
   }).join("")}</ol>
  </div>
  <div class="dwl-x" aria-hidden="true">${marcas.map(marca=>`<span style="flex:${unAnio?1:puntos.filter(item=>item.year===marca).length}">${marca}</span>`).join("")}</div>
 </div>`;
}
function calor(sel){
 const todos=serieMensual(sel,CATALOGO.years);
 const porClave=new Map(todos.map(item=>[item.year*100+item.mes,item]));
 const llenos=todos.filter(item=>!item.incompleto).map(item=>item.value);
 const mayor=Math.max(...llenos,0),menor=Math.min(...llenos,mayor);
 if(!mayor)return vacio("No hay casos en esta selección.");
 // un solo tono, de claro (pocos casos) a azul noche (muchos)
 const color=value=>{
  const parte=mayor>menor?Math.min(1,Math.max(0,(value-menor)/(mayor-menor))):1;
  const desde=[232,240,247],hasta=[15,42,68];
  return[`rgb(${desde.map((c,i)=>Math.round(c+(hasta[i]-c)*parte)).join(",")})`,parte>.45?"#fff":"#0F2234"];
 };
 return`<table class="dwc"><thead><tr><th scope="col"><span class="oculto">Año</span></th>${monthsData.map(mes=>`<th scope="col">${mes}</th>`).join("")}</tr></thead>
  <tbody>${CATALOGO.years.map(year=>`<tr class="${sel.anio&&sel.anio!==year?"apagada":""}"><th scope="row">${year}</th>${monthsData.map((_,i)=>{
   const item=porClave.get(year*100+i+1);
   if(!item)return'<td class="sin">—</td>';
   const[fondo,tinta]=color(item.value);
   const texto=`${fmtData(item.value)} casos${item.incompleto?" · mes incompleto":""}`;
   return`<td class="${item.incompleto?"incompleto":""}" style="${item.incompleto?"":`background:${fondo};color:${tinta}`}" tabindex="0" data-tip="${tip(texto,nombreMes(item))}">${fmtData(item.value)}</td>`;
  }).join("")}</tr>`).join("")}</tbody></table>`;
}
api.paginas.tiempo={
 sin:[],
 pintar(sel){
  // el archivo del departamento trae sus meses: se espera a que llegue
  if(sel.depto&&!api.hayDetalle(sel)){
   cifras("dwtCifras",[]);
   conPerfiles(sel,["dwtLinea","dwtCalor","dwtDia"],()=>{});
   ["dwtLinea","dwtCalor","dwtDia"].forEach(id=>lectura(id,""));
   return;
  }
  const puntos=serieMensual(sel,sel.years),llenos=puntos.filter(item=>!item.incompleto&&item.value);
  const orden=[...llenos].sort((a,b)=>b.value-a.value);
  const base=[
   ["Mes con más casos",orden[0]?nombreMes(orden[0]):"Sin casos",orden[0]?`${fmtData(orden[0].value)} casos`:""],
   ["Mes con menos casos",orden.length?nombreMes(orden.at(-1)):"Sin casos",orden.length?`${fmtData(orden.at(-1).value)} casos · solo meses completos`:""],
   ["Promedio por mes",llenos.length?fmtData(Math.round(sumar(llenos,item=>item.value)/llenos.length)):"—",llenos.length?`sobre ${llenos.length} meses completos con casos`:""]
  ];
  cifras("dwtCifras",[...base,["Día con más casos","…",""]]);
  $("dwtSLinea").textContent=`${sel.area} · ${sel.tema} · ${sel.periodo}. La línea punteada es el mes incompleto.`;
  $("dwtLinea").innerHTML=linea(puntos);
  if(orden.length){
   const promedio=sumar(llenos,item=>item.value)/llenos.length,sobre=variacion(promedio,orden[0].value);
   lectura("dwtLinea",`${nombreMes(orden[0])} fue el mes con más casos (${fmtData(orden[0].value)}), ${sinSigno(sobre)} por encima del promedio mensual.`);
  }else lectura("dwtLinea","");
  $("dwtSCalor").textContent=`${sel.area} · ${sel.tema}. Número de casos. Más oscuro es más casos${sel.anio?`; ${sel.anio} resaltado`:""}.`;
  $("dwtCalor").innerHTML=calor(sel);
  // promedio de cada mes del año, solo con meses completos
  const porMes=monthsData.map((_,i)=>{
   const datos=serieMensual(sel,CATALOGO.years).filter(item=>item.mes===i+1&&!item.incompleto);
   return{mes:i+1,value:datos.length?sumar(datos,item=>item.value)/datos.length:0};
  }).filter(item=>item.value);
  if(porMes.length>1){
   const alto=porMes.reduce((a,b)=>b.value>a.value?b:a),bajo=porMes.reduce((a,b)=>b.value<a.value?b:a);
   lectura("dwtCalor",`En promedio, ${mesLargo(alto.mes)} es el mes con más casos y ${mesLargo(bajo.mes)} el de menos: ${sinSigno(variacion(bajo.value,alto.value))} de diferencia.`);
  }else lectura("dwtCalor","");
  $("dwtSDia").textContent=`${sel.area} · ${sel.periodo}.`;
  conPerfiles(sel,["dwtDia"],()=>{
   const dia=detalle(sel,"dia"),mayor=Math.max(0,...dia.items.map(item=>item.value));
   const principal=dia.items.find(item=>item.value===mayor);
   cifras("dwtCifras",[...base,["Día con más casos",mayor?principal.name:"Sin dato",mayor?`${porcentaje(mayor,dia.conDato)} de los casos`:""]]);
   const menor=dia.items.filter(item=>item.value).reduce((a,b)=>b.value<a.value?b:a,{value:Infinity});
   lectura("dwtDia",dia.suficiente&&mayor?`${principal.name} es el día con más casos (${porcentaje(mayor,dia.conDato)}) y ${menor.name.toLowerCase()} el de menos (${porcentaje(menor.value,dia.conDato)}).`:"");
   $("dwtDia").innerHTML=dia.suficiente?columnas(dia.items.map(item=>({rotulo:item.name.slice(0,3),titulo:item.name,value:item.value,aviso:`${fmtData(item.value)} casos · ${porcentaje(item.value,dia.conDato)}`,clases:item.value===mayor?"destacada":"",etiqueta:item.value===mayor}))):vacio("La selección no tiene suficientes casos con día registrado.");
  });
 }
};

// =================== Modalidad ===================
const EXTRAS=["bien","vehiculo","modalidad"];
const sugeridos=dimensiones=>DELITOS_DATA.filter(crime=>dimensiones.some(dimension=>api.perfiles.get(crime.id)?.dims[dimension]))
 .sort((a,b)=>casos(b)-casos(a)).slice(0,4);
// cuando la selección mezcla delitos que no registran el dato, se ofrecen los que sí
function elegirDelito(motivo,dimensiones){
 return`<div class="dw-elige"><div>${motivo}</div><div>${sugeridos(dimensiones).map(crime=>`<button type="button" data-dw-delito="${htmlSeguro(crime.id)}">${htmlSeguro(crime.name)}</button>`).join("")}</div></div>`;
}
function tarjetaDetalle(sel,dimension,destino,subtitulo,datos){
 $(subtitulo).textContent=`${sel.area} · ${sel.tema} · ${sel.periodo}.${datos.suficiente?` Dato presente en ${porcentaje(datos.conDato,datos.total)} de los casos.`:""}`;
 if(!datos.suficiente){
  const motivo=datos.total?`${datos.conDato?`Solo ${porcentaje(datos.conDato,datos.total)} de los casos de esta selección traen`:"Ningún caso de esta selección trae"} este dato. Elige un delito que sí lo registre:`:"No hay casos en esta selección.";
  $(destino).innerHTML=datos.total?elegirDelito(motivo,[dimension]):vacio(motivo);
  lectura(destino,"");
  return null;
 }
 const items=datos.items.filter(item=>item.value).sort((a,b)=>(a.name==="Otros")-(b.name==="Otros")||b.value-a.value);
 const visibles=items.length>8?[...items.filter(item=>item.name!=="Otros").slice(0,7),
  {name:"Otros",value:sumar(items,item=>item.value)-sumar(items.filter(item=>item.name!=="Otros").slice(0,7),item=>item.value)}]:items;
 const primero=items.find(item=>item.name!=="Otros");
 lectura(destino,primero?`«${primero.name}» es lo más frecuente: ${porcentaje(primero.value,datos.conDato)} de los casos con el dato.`:"");
 $(destino).innerHTML=ranking(visibles.map(item=>({...item,texto:porcentaje(item.value,datos.conDato),aviso:`${fmtData(item.value)} casos · ${porcentaje(item.value,datos.conDato)}`})),{apagarOtros:true});
 return items[0];
}
// zona urbana o rural: una barra apilada se lee mejor que un anillo cuando una parte pasa del 90%
const COLORES_ZONA={Urbana:"var(--azul)",Rural:"var(--oro-d)",Otras:"#8C99A6"};
// habitantes urbanos y rurales (DANE) del país o del departamento, sumados en los años elegidos
function poblacionZona(sel){
 const datos=window.INDECOL_POBLACION_ZONA,area=datos?.areas[sel.depto||""];
 if(!area)return null;
 const suma=lista=>sumar(datos.years.map((year,i)=>sel.years.includes(year)?lista[i]:0),valor=>valor);
 const urbana=suma(area.urbana),rural=suma(area.rural);
 return urbana+rural?{urbana,rural,total:urbana+rural}:null;
}
function zonaGrafico(sel,partes,total){
 const mayor=[...partes].sort((a,b)=>b.value-a.value)[0];
 // «100 de cada 100» solo si de verdad son todos; si no, «más de 99»
 const redondo=Math.round(mayor.value/total*100),deCien=redondo===100&&mayor.value<total?"Más de 99":redondo;
 const barra=partes.filter(item=>item.value).map((item,indice)=>`<i tabindex="0" style="flex-grow:${item.value};background:${COLORES_ZONA[item.name]};--i:${indice}" data-tip="${tip(`${fmtData(item.value)} casos · ${porcentaje(item.value,total)}`,item.name)}" aria-label="${item.name}: ${fmtData(item.value)} casos, ${porcentaje(item.value,total)}"></i>`).join("");
 const leyenda=partes.filter(item=>item.value||item.name!=="Otras").map(item=>`<li><i style="background:${COLORES_ZONA[item.name]}"></i><span>${item.name}</span><b>${fmtData(item.value)}</b><em>${porcentaje(item.value,total)}</em></li>`).join("");
 // parte rural de cada año, con todos los años para ver la tendencia; el filtro de año se resalta
 const anios=window.INDECOL_MODALIDAD.years.map(year=>{
  const valores=api.valoresDetalle({...sel,years:[year]},"zona");
  const conDato=sumar([...valores.values()],valor=>valor);
  return{year,rural:valores.get("Rural")||0,conDato};
 }).filter(item=>item.conDato);
 const tope=Math.max(...anios.map(item=>item.rural/item.conDato),0)||1;
 const filtrado=sel.years.length<anios.length;
 const columnas=anios.map(item=>{
  const parte=item.rural/item.conDato;
  const clases=[anioParcial(item.year)?"parcial":"",filtrado&&!sel.years.includes(item.year)?"apagada":""].join(" ").trim();
  return`<li class="${clases}" data-tip="${tip(`${fmtData(item.rural)} casos rurales de ${fmtData(item.conDato)} con zona`,etiquetaAnual(item.year))}" tabindex="0"><b>${porcentaje(item.rural,item.conDato)}</b><span style="height:${Math.max(4,parte/tope*100)}%"></span><small>${item.year}${anioParcial(item.year)?"*":""}</small></li>`;
 }).join("");
 const otras=partes.find(item=>item.name==="Otras");
 const poblacion=poblacionZona(sel);
 // la población es la suma de los años elegidos; con un solo año es la población de ese año
 const barraPoblacion=poblacion?[["Urbana",poblacion.urbana],["Rural",poblacion.rural]].map(([name,value],indice)=>`<i tabindex="0" style="flex-grow:${value};background:${COLORES_ZONA[name]};--i:${indice}" data-tip="${tip(`${porcentaje(value,poblacion.total)} de los habitantes`,`Población ${name.toLowerCase()} · DANE (${name==="Urbana"?"cabecera municipal":"centros poblados y rural disperso"})`)}" aria-label="Población ${name.toLowerCase()}: ${porcentaje(value,poblacion.total)}"></i>`).join(""):"";
 return{anios,poblacion,html:`<div class="dwz">
  <div class="dwz-cabeza"><p class="dwz-titular"><b>${deCien}</b> de cada 100 casos con zona registrada son ${mayor.name==="Urbana"?"urbanos":mayor.name==="Rural"?"rurales":"de otras zonas"}</p>
  <ul class="dwz-leyenda">${leyenda}</ul></div>
  <div class="dwz-compara">
   <span>Casos</span><div class="dwz-barra" role="img" aria-label="Reparto de los casos por zona">${barra}</div>
   ${poblacion?`<span>Población</span><div class="dwz-barra dwz-pob" role="img" aria-label="Reparto de la población por zona según el DANE">${barraPoblacion}</div>`:""}
  </div>
  <p class="dwz-nota">${poblacion?`Población: proyección del DANE. `:""}${otras?.value?"«Otras» es un valor de la base del SIEDCO sin definición.":""}</p>
  ${anios.length>1?`<div class="dwz-anios"><h4>Parte rural de los casos, por año${anios.some(item=>anioParcial(item.year))?" <small>(* año incompleto)</small>":""}</h4><ol class="dwz-cols">${columnas}</ol></div>`:""}
 </div>`};
}
api.paginas.modalidad={
 sin:[],
 pintar(sel){
  const destinos=["dwmZona","dwmSitio","dwmArma","dwmExtra"];
  conPerfiles(sel,destinos,()=>{
   const zona=detalle(sel,"zona"),sitio=detalle(sel,"sitio"),arma=detalle(sel,"arma");
   $("dwmSZona").textContent=`${sel.area} · ${sel.tema} · ${sel.periodo}.`;
   const partes=["Urbana","Rural","Otras"].map(name=>zona.items.find(item=>item.name===name)||{name,value:0});
   const graficoZona=zona.suficiente?zonaGrafico(sel,partes,zona.conDato):null;
   $("dwmZona").innerHTML=graficoZona?graficoZona.html:vacio("La selección no tiene suficientes casos con zona registrada.");
   const principalSitio=tarjetaDetalle(sel,"sitio","dwmSitio","dwmSSitio",sitio);
   const principalArma=tarjetaDetalle(sel,"arma","dwmArma","dwmSArma",arma);
   const extra=EXTRAS.map(dimension=>({dimension,datos:detalle(sel,dimension)})).find(item=>item.datos.suficiente);
   if(extra){
    $("dwmTExtra").textContent=sel.crimes.length===1?tituloPerfil(extra.dimension,sel.crimes[0])
     :{bien:"Tipo de bien",vehiculo:"Tipo de vehículo",modalidad:"Modalidad según el Código Penal"}[extra.dimension];
    tarjetaDetalle(sel,extra.dimension,"dwmExtra","dwmSExtra",extra.datos);
   }else{
    $("dwmTExtra").textContent="Tipo de bien o modalidad";
    $("dwmSExtra").textContent="Este detalle solo existe en algunos delitos.";
    $("dwmExtra").innerHTML=elegirDelito("Elige uno para ver su tipo de vehículo, arma o modalidad:",EXTRAS);
    lectura("dwmExtra","");
   }
   const mayorZona=[...partes].sort((a,b)=>b.value-a.value)[0];
   let textoZona="";
   if(graficoZona&&mayorZona.value){
    textoZona=`La zona ${mayorZona.name.toLowerCase()} concentra ${porcentaje(mayorZona.value,zona.conDato)} de los casos con zona registrada.`;
    const completos=graficoZona.anios.filter(item=>!anioParcial(item.year));
    if(completos.length>1){
     const [primero,ultimo]=[completos[0],completos.at(-1)];
     const antes=porcentaje(primero.rural,primero.conDato),despues=porcentaje(ultimo.rural,ultimo.conDato);
     textoZona+=antes===despues?` La parte rural se mantiene en ${antes} de ${primero.year} a ${ultimo.year}.`:` La parte rural pasa de ${antes} en ${primero.year} a ${despues} en ${ultimo.year}.`;
    }
    const poblacion=graficoZona.poblacion,rural=partes.find(item=>item.name==="Rural").value;
    if(poblacion){
     const enCasos=porcentaje(rural,zona.conDato),enPoblacion=porcentaje(poblacion.rural,poblacion.total);
     const diferencia=Math.round(rural/zona.conDato*100)-Math.round(poblacion.rural/poblacion.total*100);
     textoZona+=` En ${sel.area==="Colombia"?"el país":sel.area}, el ${enPoblacion} de la población vive en zona rural y el ${enCasos} de los casos ocurre allí`
      +(diferencia<0?": la parte rural pesa menos en los casos que en la población.":diferencia>0?": la parte rural pesa más en los casos que en la población.":", casi la misma proporción.");
    }
    if(sel.crimes.every(crime=>crime.id.startsWith("delitos-informaticos-y-propiedad-intelectual-")))
     textoZona+=" En los delitos por internet, la zona puede indicar dónde se registró el caso más que dónde ocurrió.";
   }
   lectura("dwmZona",textoZona);
   const resumen=(rotulo,item,datos)=>[rotulo,item?item.name:"Sin dato suficiente",item?`${porcentaje(item.value,datos.conDato)} de los casos con el dato`:""];
   cifras("dwmCifras",[
    ["Casos analizados",fmtData(zona.total),`${sel.area} · ${sel.periodo}`],
    resumen("Zona principal",zona.suficiente?mayorZona:null,zona),
    resumen("Sitio más frecuente",principalSitio,sitio),
    resumen("Arma o medio más frecuente",principalArma,arma)
   ]);
  });
 }
};

// =================== Municipios ===================
const POBLACION_MINIMA=10000;
let indiceMunicipios=null;
function municipiosBase(){
 if(indiceMunicipios)return indiceMunicipios;
 indiceMunicipios=new Map([...zonaMunicipios].map(([key,item])=>[key,{key,nombre:item.name,departamento:item.department,depto:departmentKey(item.department),delitos:new Map()}]));
 DELITOS_DATA.forEach(crime=>(crime.municipalityData||[]).forEach(item=>{
  const municipio=indiceMunicipios.get(`${norm(String(item.department||"").trim())}|${norm(String(item.name||"").trim())}`);
  if(!municipio)return;
  let anios=municipio.delitos.get(crime.id);
  if(!anios)municipio.delitos.set(crime.id,anios=new Map());
  (item.years||[]).forEach(dato=>anios.set(dato.year,(anios.get(dato.year)||0)+casos(dato)));
 }));
 return indiceMunicipios;
}
const delMunicipio=(municipio,crimes,year)=>sumar(crimes,crime=>municipio.delitos.get(crime.id)?.get(year)||0);
const rotuloLugar=(municipio,sel)=>sel.depto||municipio.nombre===municipio.departamento?municipio.nombre:`${municipio.nombre} (${municipio.departamento})`;
let elegidos=["","",""];
function filasMunicipios(sel){
 const rango={startYear:sel.years[0],endYear:sel.years.at(-1)},posicion=POBLACION.years.indexOf(rango.endYear);
 return[...municipiosBase().values()].filter(item=>!sel.depto||item.depto===sel.depto).map(item=>{
  const anios=new Map(sel.years.map(year=>[year,delMunicipio(item,sel.crimes,year)]));
  const poblacion=poblacionMunicipio(item.key);
  return{...item,total:sumar([...anios.values()],valor=>valor),habitantes:poblacion?.[posicion]||0,
   tasa:tasaAnual(year=>anios.get(year)||0,poblacion,rango)};
 }).sort((a,b)=>b.total-a.total||a.nombre.localeCompare(b.nombre,"es"));
}
function compararMunicipios(sel,filas){
 const porClave=new Map(filas.map(item=>[item.key,item]));
 // se conserva lo que la persona eligió mientras siga dentro del territorio filtrado
 elegidos=elegidos.map(key=>porClave.has(key)?key:"");
 filas.slice(0,6).forEach(item=>{
  const libre=elegidos.indexOf("");
  if(libre>=0&&!elegidos.includes(item.key))elegidos[libre]=item.key;
 });
 const opciones=[...filas].sort((a,b)=>a.nombre.localeCompare(b.nombre,"es"));
 const lista=opciones.map(item=>`<option value="${htmlSeguro(item.key)}">${htmlSeguro(rotuloLugar(item,sel))}</option>`).join("");
 $("dwuComparar").innerHTML=elegidos.map((key,i)=>{
  if(!key)return"";
  const item=porClave.get(key);
  const principal=sel.crimes.map(crime=>({name:crime.name,value:sumar(sel.years,year=>delMunicipio(item,[crime],year))})).sort((a,b)=>b.value-a.value)[0];
  const anual=CATALOGO.years.map(year=>({year,value:delMunicipio(item,sel.crimes,year)})),mayor=Math.max(1,...anual.map(punto=>punto.value));
  return`<article class="dw-muni" style="--tono:${COLORES[i]}">
   <label><span class="oculto">Municipio ${i+1}</span><select data-dw-muni="${i}">${lista}</select></label>
   <dl><div><dt>Casos</dt><dd>${fmtData(item.total)}</dd></div><div><dt>Tasa</dt><dd>${fmtTasa(item.tasa)}</dd></div></dl>
   <div class="dw-chispa">${anual.map(punto=>`<i tabindex="0" class="${anioParcial(punto.year)?"parcial":""}" style="height:${Math.max(3,punto.value/mayor*100)}%" data-tip="${tip(`${fmtData(punto.value)} casos`,`${item.nombre} · ${etiquetaAnual(punto.year)}`)}"></i>`).join("")}</div>
   <small>${principal?.value?`Principal: ${htmlSeguro(principal.name)} (${fmtData(principal.value)})`:"Sin casos en la selección"}</small>
  </article>`;
 }).join("")||vacio("No hay municipios en esta selección.");
 $("dwuComparar").querySelectorAll("[data-dw-muni]").forEach(select=>select.value=elegidos[Number(select.dataset.dwMuni)]);
}
api.paginas.municipios={
 sin:[],
 pintar(sel){
  const filas=filasMunicipios(sel),conCasos=filas.filter(item=>item.total),total=sumar(conCasos,item=>item.total);
  const rango={startYear:sel.years[0],endYear:sel.years.at(-1)};
  const porTasa=conCasos.filter(item=>item.tasa!==null&&item.habitantes>=POBLACION_MINIMA).sort((a,b)=>b.tasa-a.tasa);
  const primero=conCasos[0],diez=conCasos.slice(0,10);
  cifras("dwuCifras",[
   ["Municipios con casos",fmtData(conCasos.length),`de ${fmtData(filas.length)} en ${sel.area}`],
   ["Con más casos",primero?primero.nombre:"Sin casos",primero?`${fmtData(primero.total)} casos`:""],
   ["Tasa más alta",porTasa[0]?porTasa[0].nombre:"Sin dato",porTasa[0]?`${fmtTasa(porTasa[0].tasa)} por 100.000 habitantes`:""],
   ["Los diez primeros reúnen",total?porcentaje(sumar(diez,item=>item.total),total):"—",total?`de ${fmtData(total)} casos con municipio`:""]
  ]);
  $("dwuSCasos").textContent=`${sel.area} · ${sel.tema} · ${sel.periodo}.`;
  lectura("dwuCasos",primero?`${rotuloLugar(primero,sel)} encabeza con ${fmtData(primero.total)} casos (${porcentaje(primero.total,total)}). Los diez primeros reúnen ${porcentaje(sumar(diez,item=>item.total),total)} de los casos con municipio.`:"");
  $("dwuCasos").innerHTML=ranking(diez.map(item=>({name:rotuloLugar(item,sel),value:item.total,texto:fmtData(item.total),aviso:`${fmtData(item.total)} casos · ${porcentaje(item.total,total)}`})));
  const hayTasa=aniosParaTasa(rango).length>0;
  $("dwuSTasa").textContent=hayTasa?`Casos al año por cada 100.000 habitantes (${textoAniosTasa(rango)}), en municipios de ${fmtData(POBLACION_MINIMA)} habitantes o más.`:"La tasa necesita un año completo.";
  $("dwuTasa").innerHTML=hayTasa?ranking(porTasa.slice(0,10).map(item=>({name:rotuloLugar(item,sel),value:item.tasa,texto:fmtTasa(item.tasa),aviso:`Tasa ${fmtTasa(item.tasa)} · ${fmtData(item.total)} casos`}))):vacio("Elige un año completo o todos los años para ver tasas.");
  lectura("dwuTasa",hayTasa&&porTasa[0]?`${rotuloLugar(porTasa[0],sel)} tiene la tasa más alta: ${fmtTasa(porTasa[0].tasa)} casos al año por cada 100.000 habitantes.${porTasa[0].key!==primero?.key?" No es el de más casos: por habitante el orden cambia.":""}`:"");
  $("dwuSComparar").textContent=`Elige hasta tres. Casos y tasa de ${sel.periodo}; las barras pequeñas muestran cada año.`;
  compararMunicipios(sel,filas);
 }
};
$("dashWeb").addEventListener("change",event=>{
 const select=event.target.closest("[data-dw-muni]");
 if(!select)return;
 const lugar=Number(select.dataset.dwMuni);
 elegidos[lugar]=select.value;
 api.pintar();
 $("dwuComparar").querySelector(`[data-dw-muni="${lugar}"]`)?.focus({preventScroll:true});
});

// =================== Comparativo ===================
api.paginas.comparativo={
 sin:[],
 pintar(sel){
  const anio=sel.anio||ultimoAnio,par=comparacion(anio);
  const destinos=["dwvSube","dwvBaja","dwvAnios","dwvTabla"];
  if(!par){
   cifras("dwvCifras",[["Comparación",`Sin año anterior`,`${anio} es el primer año de la base`]]);
   destinos.forEach(id=>$(id).innerHTML=vacio(`Elige un año desde ${CATALOGO.years[1]} para compararlo con el anterior.`));
   ["dwvSSube","dwvSBaja","dwvSAnios","dwvSTabla"].forEach(id=>$(id).textContent="");
   destinos.forEach(id=>lectura(id,""));
   return;
  }
  const filas=sel.crimes.map(crime=>({name:crime.name,antes:par.casos([crime],sel.depto,par.anterior),ahora:par.casos([crime],sel.depto,par.actual)}))
   .filter(item=>item.antes||item.ahora).map(item=>({...item,dif:item.ahora-item.antes,cambio:variacion(item.antes,item.ahora)}));
  const antes=sumar(filas,item=>item.antes),ahora=sumar(filas,item=>item.ahora),cambio=variacion(antes,ahora);
  const suben=filas.filter(item=>item.dif>0).sort((a,b)=>b.dif-a.dif),bajan=filas.filter(item=>item.dif<0).sort((a,b)=>a.dif-b.dif);
  const corte=anioParcial(par.actual)?`${mesesComparados()} `:"";
  cifras("dwvCifras",[
   [`${corte}${par.actual}`,fmtData(ahora),`${sel.area} · casos`],
   [`${corte}${par.anterior}`,fmtData(antes),`${sel.area} · casos`],
   ["Cambio",flecha(cambio),`${ahora>=antes?"+":"−"}${fmtData(Math.abs(ahora-antes))} casos`,sentidoDe(cambio)],
   ["Delitos que cambiaron",`${suben.length} suben · ${bajan.length} bajan`,`de ${filas.length} con casos`]
  ]);
  const lista=items=>items.length?ranking(items.slice(0,8).map(item=>({name:item.name,value:Math.abs(item.dif),
   texto:`${item.dif>0?"+":"−"}${fmtData(Math.abs(item.dif))} <small>${item.cambio===null?"nuevo":textoVariacion(item.cambio)}</small>`,
   aviso:`${fmtData(item.antes)} en ${par.anterior} → ${fmtData(item.ahora)} en ${par.actual}`}))):vacio("Ningún delito cambió en este sentido.");
  $("dwvSSube").textContent=`${sel.area} · ${par.texto}. Ordenados por casos de diferencia.`;
  $("dwvSube").innerHTML=lista(suben);
  const detalleCambio=item=>`${item.dif>0?"+":"−"}${fmtData(Math.abs(item.dif))} casos${item.cambio===null?"":`, ${textoVariacion(item.cambio)}`}`;
  lectura("dwvSube",suben[0]?`${suben[0].name} es el que más sube: ${detalleCambio(suben[0])}.`:"");
  lectura("dwvBaja",bajan[0]?`${bajan[0].name} es el que más baja: ${detalleCambio(bajan[0])}.`:"");
  $("dwvSBaja").textContent=`${sel.area} · ${par.texto}. Una baja también puede reflejar cambios en la denuncia.`;
  $("dwvBaja").innerHTML=lista(bajan);
  $("dwvSAnios").textContent=anioParcial(par.actual)?`${sel.area} · ${sel.tema}. Cada año, solo ${mesesComparados()}.`:`${sel.area} · ${sel.tema}. Años completos; ${ultimoAnio} está incompleto.`;
  $("dwvAnios").innerHTML=columnas(CATALOGO.years.map(year=>{
   const value=par.casos(sel.crimes,sel.depto,year),marcado=year===par.actual,previo=year===par.anterior;
   return{rotulo:String(year),value,aviso:`${fmtData(value)} casos`,etiqueta:marcado||previo,
    clases:[marcado?"destacada":previo?"":"apagada",anioParcial(year)&&!anioParcial(par.actual)?"parcial":""].join(" ").trim()};
  }));
  lectura("dwvAnios",cambio===null?"":`En ${sel.area} los casos ${cambio>=0?"suben":"bajan"} ${sinSigno(cambio)} frente al año anterior: ${fmtData(ahora)} casos contra ${fmtData(antes)} (${par.texto}).`);
  const territorios=mapaDepartamentos.departments.map(item=>{
   const a=par.casos(sel.crimes,item.key,par.anterior),b=par.casos(sel.crimes,item.key,par.actual);
   return{key:item.key,name:item.name,antes:a,ahora:b,cambio:variacion(a,b)};
  }).sort((a,b)=>(b.cambio??-Infinity)-(a.cambio??-Infinity)||a.name.localeCompare(b.name,"es"));
  $("dwvSTabla").textContent=`${par.texto}. Toca un departamento para filtrar; vuelve a tocarlo para ver todo el país.`;
  const caja=$("dwvTabla"),desplazado=caja.scrollTop;
  caja.innerHTML=`<table><thead><tr><th scope="col">Departamento</th><th scope="col">${par.anterior}</th><th scope="col">${par.actual}</th><th scope="col">Cambio</th></tr></thead>
   <tbody>${territorios.map((fila,i)=>`<tr class="${fila.key===sel.depto?"elegida":""}"><th scope="row"><button type="button" data-dw-dep-fila="${htmlSeguro(fila.key)}" aria-pressed="${fila.key===sel.depto}"><u aria-hidden="true">${i+1}</u>${htmlSeguro(fila.name)}</button></th><td>${fmtData(fila.antes)}</td><td>${fmtData(fila.ahora)}</td><td><span class="dw-giro ${sentidoDe(fila.cambio)}">${flecha(fila.cambio)}</span></td></tr>`).join("")}</tbody></table>`;
  caja.scrollTop=desplazado;
  const conCambio=territorios.filter(fila=>fila.cambio!==null),subenDep=conCambio.filter(fila=>fila.cambio>0);
  lectura("dwvTabla",conCambio.length?`${subenDep.length} de ${conCambio.length} departamentos suben. El mayor aumento es el de ${conCambio[0].name} (${textoVariacion(conCambio[0].cambio)}); en lugares con pocos casos, un cambio pequeño pesa mucho en el porcentaje.`:"");
 }
};

// =================== Estupefacientes ===================
const enToneladas=gramos=>`${fmtData(toneladas(gramos))} toneladas`;
const sustancia=name=>SUSTANCIAS[name]||name;
api.paginas.estupefacientes={
 sin:["depto","categoria","delito"],
 pintar(sel){
  const datos=INCAUTACIONES,anios=datos.years;
  const todo=`${anios[0].year}–${anios.at(-1).year}`;
  const elegido=anios.find(item=>item.year===sel.anio),actual=elegido||anios.at(-1);
  const anterior=anios.find(item=>item.year===actual.year-1);
  // un año sin todos sus meses se compara con esos mismos meses del anterior
  // el último mes de un año incompleto tampoco entra, como en el resto del dashboard
  const meses=new Set(actual.months.map(item=>item.month).filter(mes=>!mesIncompleto(actual.year,mes)));
  const enMeses=item=>sumar(item.months.filter(mes=>meses.has(mes.month)),mes=>mes.grams);
  const cambio=anterior?variacion(enMeses(anterior),enMeses(actual)):null;
  const periodo=elegido?etiquetaIncautacion(elegido):todo;
  const corte=meses.size<12?`${monthsData[0].toLowerCase()}–${monthsData[Math.max(...meses)-1].toLowerCase()} `:"";
  const lider=datos.substances[0],mayor=datos.largest;
  cifras("dweCifras",[
   ["Toneladas incautadas",enToneladas(elegido?elegido.grams:datos.grams),periodo],
   ["Cambio anual",flecha(cambio),anterior?`${corte}${actual.year} frente a ${corte}${anterior.year}`:"No hay año anterior",sentidoDe(cambio)],
   ["Sustancia principal",sustancia(lider.name),`${porcentaje(lider.grams,datos.grams)} del total ${todo}`],
   ["Mayor incautación registrada",enToneladas(mayor.grams),`${sustancia(mayor.substance)} · ${nombreLugar(mayor.department)} · ${mesLargo(mayor.month)} de ${mayor.year}`]
  ]);
  const tope=lista=>Math.max(...lista.map(item=>item.value));
  const serie=elegido
   ?elegido.months.map(item=>({rotulo:monthsData[item.month-1],titulo:`${monthsData[item.month-1]} ${elegido.year}`,value:item.grams/1e6,aviso:enToneladas(item.grams)}))
   :anios.map(item=>({rotulo:String(item.year),titulo:etiquetaIncautacion(item),value:item.grams/1e6,aviso:enToneladas(item.grams),
     boton:`data-dw-anio="${item.year}" role="button"`,clases:item.months.length<12?"parcial":""}));
  const pico=tope(serie);
  serie.forEach(item=>{if(item.value===pico){item.clases=`${item.clases||""} destacada`.trim();item.etiqueta=true}});
  $("dweTSerie").textContent=elegido?`Toneladas por mes en ${elegido.year}`:"Toneladas por año";
  $("dweSSerie").textContent=elegido?"Un solo operativo grande puede producir un salto. Elige «Todos los años» para volver.":`Toca un año para verlo mes a mes. ${anios.at(-1).months.length<12?`${anios.at(-1).year} está incompleto.`:""}`;
  $("dweSerie").innerHTML=columnas(serie);
  const cima=serie.find(item=>item.value===pico);
  lectura("dweSerie",cima&&pico?`${elegido?`${(nombre=>nombre[0].toUpperCase()+nombre.slice(1))(mesLargo(monthsData.indexOf(cima.rotulo)+1))} fue el mes con más toneladas incautadas en ${elegido.year}`:`${cima.rotulo} fue el año con más toneladas incautadas`}: ${cima.aviso}.`:"");
  const lista=(items,nombre)=>ranking(items.map(item=>({name:nombre(item),value:item.grams,texto:enToneladas(item.grams),aviso:`${enToneladas(item.grams)} · ${porcentaje(item.grams,datos.grams)} del total`})));
  const alcance=`Total ${todo}: el filtro de año no cambia esta lista.`;
  ["dweSSustancia","dweSDepto","dweSMuni"].forEach(id=>$(id).textContent=alcance);
  $("dweSustancia").innerHTML=lista(datos.substances,item=>sustancia(item.name));
  $("dweDepto").innerHTML=lista(datos.departments,item=>nombreLugar(item.name));
  lectura("dweSustancia",`${sustancia(lider.name)} es ${porcentaje(lider.grams,datos.grams)} de todo lo incautado de ${anios[0].year} a ${anios.at(-1).year}.`);
  lectura("dweDepto",datos.departments[0]?`${nombreLugar(datos.departments[0].name)} concentra ${porcentaje(datos.departments[0].grams,datos.grams)} de las toneladas incautadas.`:"");
  const muni=datos.municipalities[0];
  lectura("dweMuni",muni?`${nombreLugar(muni.name)} es el municipio con más toneladas incautadas: ${enToneladas(muni.grams)}.`:"");
  $("dweMuni").innerHTML=lista(datos.municipalities,item=>{
   const municipio=nombreLugar(item.name),departamento=nombreLugar(item.department);
   return municipio===departamento?municipio:`${municipio} (${departamento})`;
  });
 }
};
})();
