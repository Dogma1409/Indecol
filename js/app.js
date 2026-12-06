const DELITOS=[];
// quitar tildes a un nombre es lento y la página repite siempre los mismos: cada uno se calcula una vez
const textosNormalizados=new Map(),clavesDepartamento=new Map();
const norm=value=>{
 const texto=String(value??"");
 let limpio=textosNormalizados.get(texto);
 if(limpio===undefined){
  limpio=texto.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  textosNormalizados.set(texto,limpio);
 }
 return limpio;
};
const formatoNumero=new Intl.NumberFormat("es-CO",{maximumFractionDigits:0});
const compararTexto=new Intl.Collator("es").compare;
const reduce=false;
const dvMain=document.getElementById("dvMain"),dvNav=document.getElementById("dvNav"),dvQ=document.getElementById("dvQ"),dvSide=document.getElementById("dvSide"),dvTg=document.getElementById("dvTg");
dvNav.innerHTML='<p class="dv-vacio" id="dvNo" hidden>No hay resultados para esa búsqueda.</p>';
dvNav.addEventListener("click",event=>{
 const button=event.target.closest(".dgh");
 if(button){const group=button.parentNode,open=!group.classList.contains("open");group.classList.toggle("open",open);button.setAttribute("aria-expanded",String(open))}
 else if(event.target.closest("a")){dvSide.classList.remove("open");dvTg.setAttribute("aria-expanded","false")}
});
dvQ.addEventListener("input",()=>{
 const query=norm(dvQ.value.trim());let hasResults=false;
 dvNav.classList.toggle("q",Boolean(query));
 dvNav.querySelectorAll(".dg").forEach(group=>{let count=0;group.querySelectorAll(".di").forEach(item=>{const matches=!query||item.dataset.q.includes(query);item.hidden=!matches;if(matches)count++});group.hidden=!count;if(count)hasResults=true});
 document.getElementById("dvNo").hidden=hasResults;
});
dvTg.addEventListener("click",()=>{const open=dvSide.classList.toggle("open");dvTg.setAttribute("aria-expanded",String(open))});
const CATALOGO=window.INDECOL_CATALOGO;
if(!CATALOGO)throw new Error("No se pudo cargar assets/data/catalogo.js. Genera el catálogo desde DataBase/Hecho_Final.csv.");
const CATEGORIAS=CATALOGO.categories;
// ===== nombres para mostrar: la base viene en mayúsculas y sin tildes =====
const NOMBRES_CATALOGO={
 "CONTROL DE ARMAS, SUSTANCIAS Y CAPTURAS":"Control de armas, sustancias y capturas",
 "DELITOS CONTRA BIENES Y RECURSOS":"Delitos contra bienes y recursos",
 "DELITOS CONTRA LA VIDA E INTEGRIDAD":"Delitos contra la vida e integridad",
 "DELITOS INFORMATICOS Y PROPIEDAD INTELECTUAL":"Delitos informáticos y propiedad intelectual",
 "GESTION Y FUNCION PUBLICA":"Gestión y función pública",
 "LIBERTAD, MOVILIDAD HUMANA Y SECUESTROS":"Libertad, movilidad humana y secuestros",
 "MODALIDADES DE HURTOS":"Modalidades de hurtos",
 "PROTECCION AMBIENTAL Y ANIMAL":"Protección ambiental y animal",
 "VEHICULOS Y TRANSITO":"Vehículos y tránsito",
 "Incautacion Armas de Fuego":"Incautación de armas de fuego","Incautacion de Estupefacientes":"Incautación de estupefacientes",
 "Extorsion":"Extorsión","Delitos Sexuales":"Delitos sexuales","Injuria y Calumnia":"Injuria y calumnia","Lesiones Personales":"Lesiones personales",
 "Violencia Intrafamiliar":"Violencia intrafamiliar","Delitos Informaticos":"Delitos informáticos","Derechos de Autor":"Derechos de autor",
 "Contra Administracion Publica":"Contra la administración pública","Violencia a Servidor Publico":"Violencia a servidor público",
 "Secuestro Extorsivo":"Secuestro extorsivo","Secuestro Simple":"Secuestro simple","Trafico Migrantes":"Tráfico de migrantes","Trata Personas":"Trata de personas",
 "Hurto a Automotores":"Hurto a automotores","Hurto a Comercio":"Hurto a comercio","Hurto a Entidades Financieras":"Hurto a entidades financieras",
 "Hurto a Motocicletas":"Hurto a motocicletas","Hurto a Personas":"Hurto a personas","Hurto a Residencias":"Hurto a residencias",
 "Pirateria Terrestre":"Piratería terrestre","Delitos Contra El Medio Ambiente":"Delitos contra el medio ambiente","Maltrato Animal":"Maltrato animal",
 "Automotores Recuperados":"Automotores recuperados","Homicidios en Accidentes de Transito":"Homicidios en accidentes de tránsito",
 "Lesiones en Accidentes de Transito":"Lesiones en accidentes de tránsito","Motocicletas Recuperadas":"Motocicletas recuperadas"
};
const sinTildes=texto=>texto.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
const PALABRAS_CON_TILDE=new Map("Acacías Acandí Achí Águila Agustín Albán Alcalá Alejandría Amagá Andalucía Andaquíes Andrés Ángel Angelópolis Anorí Anzá Anzoátegui Apartadó Apía Apicalá Ariguaní Arbeláez Atlántico Bagadó Bahía Bajirá Bárbara Baudó Belalcázar Belén Beltrán Berrío Betéitiva Bogotá Bojacá Bojayá Bolívar Boyacá Briceño Buriticá Busbanzá Cáceres Cáchira Cácota Caguán Cajibío Cajicá Calarcá Cañasgordas Cantón Caparrapí Cáqueza Caquetá Caracolí Carcasí Carreño Carurú Cereté Cértegui Chachagüí Chaguaní Chairá Chalán Chámeza Charalá Chía Chigorodó Chinácota Chinchiná Chinú Chipatá Chiquinquirá Chíquiza Chiriguaná Chitagá Chivatá Choachí Chocó Chocontá Chucurí Ciénaga Ciénega Cocorná Colón Colosó Cómbita Concepción Consacá Contratación Convención Córdoba Córdobas Covarachía Coveñas Cristóbal Cubará Cucunubá Cúcuta Cuítiva Curití Curumaní Darién Distracción Ebéjico Elías Entrerríos Facatativá Florián Fómeque Fundación Fúquene Fusagasugá Gachalá Gachancipá Gachantivá Gachetá Gaitán Galán Gámbita Gámeza Garzón Génova Girón Gómez González Guacarí Guachené Guachetá Gualmatán Guapí Guapotá Guatapé Guataquí Guática Guavatá Guayatá Güepsa Güicán Gutiérrez Guzmán Hacarí Herrán Ibagué Imués Inírida Inzá Íquira Iró Itagüí Jambaló Jamundí Jardín Jericó Jerónimo Jerusalén Jesús Joaquín Jordán José Junín Juradó Landázuri Leguízamo Lejanías Lérida Líbano Lloró López Lucía Magangué Magüí Málaga Manatí Maní Mapiripán María Maripí Martín Matías Medellín Milán Mistrató Mitú Mompós Monguí Moniquirá Moñitos Montañita Montelíbano Montería Murindó Mutatá Nariño Nátaga Nechí Necoclí Nemocón Norosí Nóvita Nunchía Nuquí Ocaña Oicatá Opón Orocué Pácora Páez Páramo Patía Payán Peña Peñol Peñón Piendamó Pijiño Piñón Piojó Playón Popayán Potosí Pulí Puracé Purificación Purísima Quibdó Quinchía Quindío Quípama Ramiriquí Ráquira Repelón Retén Río Riofrío Rondón Rosalía Saboyá Sácama Sáchica Sahagún Saldaña Samacá Samaná Sampués Sandoná Santafé Sebastián Sesquilé Sibaté Simití Sincé Sipí Síquima Soatá Socotá Sofía Sonsón Sopetrán Sopó Soracá Sotaquirá Sotará Suárez Supatá Supía Suratá Susacón Sutamarchán Tablón Tadó Támesis Tarazá Tibaná Tibú Timaná Timbío Timbiquí Tinjacá Tocancipá Togüí Tolú Tomás Tópaga Topaipí Toribío Totoró Tubará Tuchín Tuluá Túquerres Turmequé Ubalá Ubaté Úmbita Umbría Unguía Unión Upía Urabá Uré Usiacurí Útica Valparaíso Vegachí Vélez Vianí Vigía Villagarzón Villagómez Villamaría Villapinzón Viotá Viracachá Yacopí Yalí Yolombó Yondó Zapayán Zenón Zetaquirá Zipacón Zipaquirá Guainía Vaupés Machetá Támara Asís".split(" ").map(palabra=>[sinTildes(palabra),palabra]));
const PALABRAS_MENORES=new Set(["de","del","la","las","los","y","el","en","reportado"]);
function nombreLugar(texto){
 if(!texto)return texto;
 return String(texto).replace(/\s*\(CT\)/i,"").trim().split(/\s+/).map((parte,indice)=>
  /^D\.C\.?$/i.test(parte)?"D.C.":parte.replace(/[\p{L}]+/gu,palabra=>{
   const minuscula=palabra.toLowerCase();
   if(indice&&PALABRAS_MENORES.has(minuscula))return minuscula;
   return PALABRAS_CON_TILDE.get(palabra.toUpperCase())||palabra[0].toUpperCase()+minuscula.slice(1);
  })
 ).join(" ").replace(/^Guajira$/,"La Guajira");
}
// si el municipio y el departamento se llaman igual (Bogotá), se escribe una sola vez
const etiquetaLugar=(municipio,departamento)=>{
 const clave=texto=>sinTildes(String(texto)).replace(/\./g,"");
 return !departamento||clave(municipio)===clave(departamento)?municipio:`${municipio} · ${departamento}`;
};
CATEGORIAS.forEach(categoria=>{
 categoria.rawName=categoria.name;categoria.name=NOMBRES_CATALOGO[categoria.name]||categoria.name;
 categoria.crimes.forEach(delito=>{
  delito.rawName=delito.name;delito.name=NOMBRES_CATALOGO[delito.name]||delito.name;
  [...(delito.municipalityData||[]),...(delito.municipalities||[])].forEach(lugar=>{
   lugar.rawName=lugar.name;lugar.rawDepartment=lugar.department;
   lugar.name=nombreLugar(lugar.name);lugar.department=nombreLugar(lugar.department);
  });
 });
});
// iconos de línea, iguales en estilo, para cada categoría
const ICONOS_CATEGORIA={
 "control-de-armas-sustancias-y-capturas":"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
 "delitos-contra-bienes-y-recursos":"M4 7h15a1 1 0 011 1v11H5a2 2 0 01-2-2V6a2 2 0 012-2h12v3M16 13h1",
 "delitos-contra-la-vida-e-integridad":"M12 20s-8-4.8-8-10.5A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.500C20 15.200 12 20 12 20z",
 "delitos-informaticos-y-propiedad-intelectual":"M3 5h18v11H3zM8 20h8M12 16v4",
 "gestion-y-funcion-publica":"M3 9l9-5 9 5zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18",
 "libertad-movilidad-humana-y-secuestros":"M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.700l-1.500 1.500M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1.500-1.500",
 "modalidades-de-hurtos":"M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3M12 14.500v2",
 "proteccion-ambiental-y-animal":"M5 19C4 10 10 4 20 4c0 10-6 16-15 15zM5 19l8-8",
 "vehiculos-y-transito":"M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v3M17 16v3"
};
const iconoCategoria=id=>`<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS_CATEGORIA[id]||"M5 19V10M12 19V5M19 19v-6"}"/></svg>`;
const DELITOS_DATA=CATEGORIAS.flatMap(c=>c.crimes.map(d=>({...d,category:c})));
const CATEGORIA_POR_ID=new Map(CATEGORIAS.map(c=>[c.id,c]));
const DELITO_POR_ID=new Map(DELITOS_DATA.map(d=>[d.id,d]));
const htmlSeguro=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
// toda la página muestra enteros; una cantidad pequeña se ve como «<1» y no como 0
const fmtData=value=>{
 const numero=Number(value||0);
 return numero>0&&numero<.5?"<1":formatoNumero.format(numero);
};
const enteroOMenor=valor=>valor>0&&valor<.5?valor:Math.round(valor);
const casos=item=>Number(item?.cases ?? 0);
const periodo=items=>items.length?`${items[0].year}–${items[items.length-1].year}`:"Sin fechas válidas";
const monthsData=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const coberturaAnual=new Map((CATALOGO.yearCoverage||[]).map(item=>[item.year,item]));
const anioParcial=year=>coberturaAnual.has(year)&&!coberturaAnual.get(year).complete;
const etiquetaAnual=year=>{
 const coverage=coberturaAnual.get(year);
 if(!coverage||coverage.complete)return String(year);
 const months=coverage.monthsAvailable.map(month=>monthsData[month-1]).filter(Boolean);
 return `${year} · parcial${coverage.monthsAvailable.length?` (hasta ${MESES_COMPLETOS[coverage.monthsAvailable.at(-1)-1]})`:""}`;
};
const periodosCompletos=new Set(
 [...coberturaAnual.values()].filter(item=>item.complete).map(item=>item.year)
);

// un delito cuenta como reportado si tiene registros, aunque no sume casos (estupefacientes se mide en toneladas)
const conRegistros=(years,range)=>(years||[]).some(item=>item.year>=range.startYear&&item.year<=range.endYear&&item.records>0);
const textoDelitos=(reportados,conCasos)=>`${reportados} ${reportados===1?"delito":"delitos"}${reportados>conCasos?` (${conCasos} suman casos; la incautación de estupefacientes se mide en toneladas)`:""}`;
// color según el volumen: 1 = el valor más alto; 2 = el segundo y el tercero (si hay más de tres datos); 0 = los demás
function nivelDato(valor,valores){
 if(!(valor>0))return 0;
 const mayores=valores.filter(otro=>otro>valor).length;
 return !mayores?1:valores.length>3&&mayores<3?2:0;
}
const claseNivel=nivel=>["","is-max","is-alto"][nivel];
const claveColores=(cantidad,conDemas=true)=>cantidad>3?`<ul class="data-clave" aria-label="Significado de los colores"><li class="es-max">El más alto</li><li class="es-alto">2.º y 3.º</li>${conDemas?"<li>Los demás</li>":""}</ul>`:"";
function graficaDatos(items,valueOf,labelOf,horizontal=false){
 if(!items.length)return '<p class="data-empty">No hay datos válidos para este gráfico.</p>';
 const max=Math.max(1,...items.map(valueOf));
 const valores=items.map(valueOf);
 if(horizontal)return `${claveColores(items.length)}<div class="data-bars horizontal">${items.map(item=>{
  const value=valueOf(item);
  return `<div class="data-row ${claseNivel(nivelDato(value,valores))}" title="${htmlSeguro(labelOf(item))}: ${fmtData(value)}">
   <span>${htmlSeguro(labelOf(item))}</span><i><b data-bar-target style="--bar:${Math.max(value>0?1:0,value/max*100)}%"></b></i><strong data-count-value="${value}">0</strong>
  </div>`;
 }).join("")}</div>`;
 return `${claveColores(items.length)}<div class="data-bars">${items.map((item,index)=>{
  const value=valueOf(item),height=Math.max(value>0?3:0,value/max*100);
  return `<div class="data-bar ${claseNivel(nivelDato(value,valores))}" title="${htmlSeguro(labelOf(item))}: ${fmtData(value)}">
   <b data-count-value="${value}">0</b><i data-bar-target style="--bar:${height}%;--i:${index}"></i><span>${htmlSeguro(labelOf(item))}</span>
  </div>`;
 }).join("")}</div>`;
}
function graficaAnillo(items,valueOf,labelOf,title,paleta){
 const entries=items.map(item=>({item,value:Number(valueOf(item))}))
  .filter(entry=>Number.isFinite(entry.value)&&entry.value>0);
 const total=entries.reduce((sum,entry)=>sum+entry.value,0);
 if(!total)return '<p class="data-empty">No hay datos válidos para este gráfico.</p>';
 // colores de la página; el amarillo queda en la primera porción, que es la mayor
 const colors=paleta||["#F2C94C","#203D56","#9C7230","#57758C","#C88E3A","#6E597B","#4F7A68","#B2604C","#817A4B"];
 const circumference=2*Math.PI*68;
 let offset=0;
 const segments=entries.map((entry,index)=>{
  const length=circumference*entry.value/total;
  const color=colors[index%colors.length];
  const segment=`<circle class="data-donut-segment" cx="110" cy="110" r="68" stroke="${color}" stroke-dasharray="0 ${circumference.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" style="--donut-length:${length.toFixed(2)}px;--donut-circumference:${circumference.toFixed(2)}px;--donut-index:${index}" transform="rotate(-90 110 110)"><title>${htmlSeguro(labelOf(entry.item))}: ${fmtData(entry.value)} (${porcentaje(entry.value,total)})</title></circle>`;
  offset+=length;
  return segment;
 }).join("");
 const legend=entries.map((entry,index)=>{
  const color=colors[index%colors.length];
  const share=porcentaje(entry.value,total);
  return `<li style="--donut-index:${index}"><i aria-hidden="true" style="--donut-color:${color}"></i><span class="data-donut-label">${htmlSeguro(labelOf(entry.item))}</span><strong>${share}<small>${fmtData(entry.value)} casos</small></strong></li>`;
 }).join("");
 return `<div class="data-donut-layout" data-graph-donut>
  <svg class="data-donut" viewBox="0 0 220 220" role="img" aria-label="${htmlSeguro(title)}">
   <circle class="data-donut-track" cx="110" cy="110" r="68"/>
   ${segments}
   <text class="data-donut-total" x="110" y="106" text-anchor="middle">${fmtData(total)}</text>
   <text class="data-donut-caption" x="110" y="127" text-anchor="middle">casos</text>
  </svg>
  <ul class="data-donut-legend">${legend}</ul>
 </div>`;
}
function graficaLineas(series,labels,title){
 const visibles=series.filter(item=>item.values.some(value=>value>0));
 if(!labels.length||!visibles.length)return '<p class="data-empty">No hay datos válidos para este gráfico.</p>';
 const top=46,bottom=222;
 // En contenedores angostos se dibuja una segunda versión: solo rotula el máximo y el mínimo, y lista todas las cifras debajo.
 const dibujar=({clase,width,height,left,right,resumen,paso})=>{
 const max=Math.max(1,...visibles.flatMap(item=>item.values));
 const xAt=index=>labels.length===1?(left+right)/2:left+(right-left)*index/(labels.length-1);
 const yAt=value=>bottom-(bottom-top)*value/max;
 // en conteos enteros la marca del medio también es entera
 const yTicks=Number.isInteger(max)?[...new Set([max,Math.round(max/2),0])]:[max,max/2,0];
 const grids=yTicks.map(value=>{
  const y=yAt(value);
  return `<line class="data-line-grid" x1="${left}" y1="${y}" x2="${right}" y2="${y}"/><text class="data-line-y" x="${left-8}" y="${y+4}" text-anchor="end">${htmlSeguro(fmtData(value))}</text>`;
 }).join("");
 const xLabels=labels.map((label,index)=>`<text class="data-line-x" x="${xAt(index)}" y="${bottom+23}" text-anchor="middle">${htmlSeguro(label)}</text>`).join("");
 const groups=visibles.map((item,seriesIndex)=>{
  const points=item.values.map((value,index)=>`${index?"L":"M"}${xAt(index).toFixed(2)},${yAt(value).toFixed(2)}`).join(" ");
  const color=seriesIndex%2?"var(--oro-d)":"var(--azul)";
  const circles=item.values.map((value,index)=>`<circle class="data-line-point ${claseNivel(nivelDato(value,item.values))}" cx="${xAt(index)}" cy="${yAt(value)}" r="${[4,6,5][nivelDato(value,item.values)]}" style="--line-color:${color}"><title>${htmlSeguro(item.name)} · ${htmlSeguro(labels[index])}: ${htmlSeguro(fmtData(value))}</title></circle>`).join("");
  const maximo=item.values.indexOf(Math.max(...item.values)),minimo=item.values.indexOf(Math.min(...item.values));
  const dataLabels=item.values.map((value,index)=>{
   if(resumen&&index!==maximo&&index!==minimo)return "";
   // la primera y la última cifra se alinean hacia dentro para no chocar con el eje ni salirse del gráfico
   const ancla=index===0&&labels.length>1?"start":index===labels.length-1&&labels.length>1?"end":"middle";
   const x=xAt(index)+(ancla==="start"?-5:ancla==="end"?5:0);
   const debajo=resumen&&index===minimo&&index!==maximo&&yAt(value)+20<bottom-4;
   const y=debajo?yAt(value)+20+seriesIndex*12:Math.max(14,yAt(value)-11-seriesIndex*12);
   return `<text class="data-line-value-label" x="${x}" y="${y}" text-anchor="${ancla}">${htmlSeguro(fmtData(value))}</text>`;
  }).join("");
  return `<g class="data-line-series" data-graph-line style="--line-color:${color}"><path class="data-line-path" pathLength="1" d="${points}"/>${circles}${dataLabels}</g>`;
 }).join("");
 const legend=visibles.length>1?`<g class="data-line-legend">${visibles.map((item,index)=>`<g transform="translate(${left+index*paso},${height-16})"><circle r="4" cy="-4" style="fill:${index%2?"var(--oro-d)":"var(--azul)"}"/><text x="10">${htmlSeguro(item.name)}</text></g>`).join("")}</g>`:"";
 return `<svg class="data-line-chart ${clase}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${htmlSeguro(title)}">${grids}<line class="data-line-axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/>${groups}${xLabels}${legend}</svg>`;
 };
 const cifras=labels.map((label,index)=>`<div><span>${htmlSeguro(label)}</span>${visibles.map(item=>`<b>${htmlSeguro(fmtData(item.values[index]))}</b>`).join("")}</div>`).join("");
 return `<div class="data-line-wrap">${dibujar({clase:"data-line-wide",width:760,height:visibles.length>1?300:258,left:64,right:728,resumen:false,paso:220})}${dibujar({clase:"data-line-narrow",width:320,height:visibles.length>1?276:256,left:60,right:304,resumen:true,paso:130})}<div class="data-line-values">${cifras}</div>${claveColores(labels.length,false)}</div>`;
}
// La página anima siempre, aunque el equipo tenga desactivados los efectos de animación.
// Para volver a respetar esa opción: matchMedia("(prefers-reduced-motion: reduce)").
const movimientoReducido={matches:false};
const animacionesNumero=new WeakMap();
// Cada barra, línea, anillo o cifra se anima al entrar en pantalla y se reinicia al salir por abajo.
const enSiguienteCuadro=fn=>requestAnimationFrame(()=>requestAnimationFrame(fn));
function animarNumero(elemento){
 const objetivo=Number(elemento.dataset.countValue);
 const token={};animacionesNumero.set(elemento,token);
 if(!Number.isFinite(objetivo)){elemento.textContent="N/D";return}
 if(movimientoReducido.matches){elemento.textContent=fmtData(objetivo);return}
 const inicio=performance.now(),duracion=1050;
 elemento.textContent="0";
 function actualizar(ahora){
  if(animacionesNumero.get(elemento)!==token)return;
  const progreso=Math.min((ahora-inicio)/duracion,1),suave=1-Math.pow(1-progreso,3);
  const valor=progreso===1?objetivo:Number.isInteger(objetivo)?Math.round(objetivo*suave):objetivo*suave;
  elemento.textContent=fmtData(valor);
  if(progreso<1)requestAnimationFrame(actualizar);
 }
 requestAnimationFrame(actualizar);
}
// querySelectorAll incluyendo el propio elemento
const consigo=(raiz,selector)=>[...(raiz.matches?.(selector)?[raiz]:[]),...raiz.querySelectorAll(selector)];
function revelarAnalisis(bloque){
 bloque.classList.add("data-revealed");
 consigo(bloque,"[data-count-value]").forEach(numero=>{if(!animacionesNumero.has(numero))animarNumero(numero)});
 // si el bloque ya salió de pantalla antes del siguiente cuadro, no se anima
 const activar=(selector,clase)=>consigo(bloque,selector).forEach(item=>{
  enSiguienteCuadro(()=>{if(bloque.classList.contains("data-revealed"))item.classList.add(clase)});
 });
 activar("[data-bar-target]","data-bar-revealed");
 activar("[data-graph-line]","data-line-revealed");
 activar("[data-graph-donut]","data-donut-revealed");
}
// Devuelve un bloque a su estado inicial para que la animación se repita al volver a la página.
function reiniciarGrafico(bloque){
 consigo(bloque,".data-revealed").forEach(item=>item.classList.remove("data-revealed"));
 consigo(bloque,".data-bar-revealed").forEach(item=>item.classList.remove("data-bar-revealed"));
 consigo(bloque,".data-line-revealed").forEach(item=>item.classList.remove("data-line-revealed"));
 consigo(bloque,".data-donut-revealed").forEach(item=>item.classList.remove("data-donut-revealed"));
 consigo(bloque,"[data-count-value]").forEach(item=>{animacionesNumero.delete(item);item.textContent="0"});
}
// Las piezas de un bloque que se animan por separado.
function unidadesGraficas(bloque){
 return new Set(consigo(bloque,"[data-count-value],[data-bar-target],[data-graph-line],[data-graph-donut]")
  .map(item=>item.closest(".data-line-wrap,[data-graph-donut],.data-row,.data-bar,li")||item.parentElement));
}
function animarAnalisis(raiz,reiniciar=false){
 consigo(raiz,".data-animate").forEach(bloque=>{
  if(reiniciar)reiniciarGrafico(bloque);
  unidadesGraficas(bloque).forEach(unidad=>{
   unidad.dataset.unidad="";
   if(movimientoReducido.matches&&!unidad.classList.contains("data-revealed"))revelarAnalisis(unidad);
  });
 });
 enSiguienteCuadro(revelarAnalisisVisibles);
}
// ===== el contenido aparece al bajar y vuelve a ocultarse al subir =====
const APARECE=[
 ".hero>.hc>*",".hero-visual",".today>*",".sum>div",".blk>.data-eyebrow",".blk>h2",".blk>p",".mas-proyecto",
 "#info>.info-card",".info-videos>:not(.info-videos-grid)",".info-video-slot",
 ".analysis-controls",".analysis-findings>*",".analysis-howto",".analysis-narrative",".analysis-page>.data-note",
 ".analysis-page>.data-panel:not(.zone-panel)",".data-panel>h3",".data-panel>p",".data-panel>div:not(.department-map-layout,.perfil-grid)",
 ".data-panel-heading",".data-panel .chart-reading",".department-compare",".department-compare>h4",".department-compare>div",".perfil-caja",".canales>li",
 ".department-map-layout",".map-credit",".map-top-list>li",".department-compare tbody tr",".data-row",
 ".zone-panel>:not(#zoneResult)","#zoneResult>:not(.zone-charts)",".zone-charts>*",".zone-subpanel>*",
 ".data-back",".data-hero","#delitos .data-panel",".data-crime","#delitos .data-note",
 ".team-group>h3",".team-cards>*",".rpubs-card",".hallazgos-titulo",".hallazgos>*",".accesos>a",".dbt",".dbf",
 ".hd-cifras>li",".hd-cascada>li",".hd-leyenda",".hd-columnas",".hd-origen",".hd-iguales",".hd-familias>li",".hd-tiempo>li",".hd-formas>li",".hd-tabla thead",".hd-tabla tbody tr",
 ".jv-cifras>li",".jv-barras>li",".jv-riesgos>li",".jv-pasos>li",".jv-conclusion>li"
].join(",");
// forma de entrada: por defecto suben; algunas piezas crecen o entran desde un lado
const ENTRADAS=[
 ["ap-zoom",".jv-cifras>li,.jv-riesgos>li,.accesos>a,.hallazgos>*,.sum>div,#info>.info-card,.analysis-findings>*,.team-cards>*,.info-video-slot,.hero-visual,.department-map-layout,.data-hero,.dbf"],
 ["ap-izq",".today-copy,.hero>.hc>*,.data-crime,.hd-tiempo>li"],
 ["ap-der",".today-stat"],
 ["ap-fila",".jv-barras>li,.jv-pasos>li,.data-row,.map-top-list>li,.department-compare tbody tr,.hd-familias>li,.hd-cascada>li"]
];
const esperasAparicion=new WeakMap();
const introAbierta=()=>{const intro=document.getElementById("ix");return Boolean(intro)&&!intro.hidden&&!intro.classList.contains("out")};
// posición según la maquetación, sin contar los desplazamientos de las propias animaciones
function posicion(elemento){
 let nodo=elemento;
 while(nodo&&!(nodo instanceof HTMLElement))nodo=nodo.parentElement;
 const alto=nodo?.offsetHeight||0,izquierda=nodo?.offsetLeft||0;
 let documento=0;
 for(;nodo;nodo=nodo.offsetParent)documento+=nodo.offsetTop;
 return{alto,izquierda,documento,pantalla:documento-scrollY};
}
// se ve lo que está por encima de la franja inferior; la primera pantalla de cada sección se ve siempre
function debeVerse({documento,pantalla}){
 const alFinal=scrollY+innerHeight>=document.documentElement.scrollHeight-2;
 return documento<innerHeight||pantalla<innerHeight-(alFinal?0:Math.min(90,innerHeight*.1));
}
const estaOculto=elemento=>elemento.classList.contains("ap")&&!elemento.classList.contains("ap-ver");
function ocultar(elemento,animado){
 clearTimeout(esperasAparicion.get(elemento));
 elemento.style.removeProperty("--espera");
 elemento.classList.remove("ap-ver");
 elemento.classList.toggle("ap-sale",animado);
 elemento.classList.add("ap",...ENTRADAS.filter(([,selector])=>elemento.matches(selector)).map(([clase])=>clase));
}
function aparecer(elemento,espera){
 elemento.style.setProperty("--espera",`${espera}ms`);
 elemento.classList.remove("ap-sale");
 elemento.classList.add("ap-ver");
 // al terminar se quitan las clases para que cada elemento recupere sus propios efectos
 esperasAparicion.set(elemento,setTimeout(()=>{
  elemento.classList.remove("ap","ap-ver",...ENTRADAS.map(([clase])=>clase));
  elemento.style.removeProperty("--espera");
 },espera+950));
}
function revisarPagina(){
 const pagina=document.querySelector(".pg.active");
 if(!pagina||introAbierta())return;
 // primero se mide todo y después se cambian las clases
 const entran=[],salen=[],graficos=[];
 pagina.querySelectorAll("[data-aparece]").forEach(elemento=>{
  const lugar=posicion(elemento);
  if(!lugar.alto)return;
  if(!debeVerse(lugar)){if(!estaOculto(elemento))salen.push(elemento)}
  else if(estaOculto(elemento))entran.push({elemento,...lugar});
 });
 pagina.querySelectorAll("[data-unidad]").forEach(unidad=>{
  const lugar=posicion(unidad);
  if(lugar.alto)graficos.push([unidad,debeVerse(lugar)]);
 });
 salen.forEach(elemento=>ocultar(elemento,true));
 // las piezas que entran a la vez aparecen en cascada, de arriba abajo y de izquierda a derecha
 entran.sort((a,b)=>a.documento-b.documento||a.izquierda-b.izquierda)
  .forEach(({elemento},orden)=>aparecer(elemento,Math.min(orden,7)*90));
 graficos.forEach(([unidad,visible])=>{
  const revelada=unidad.classList.contains("data-revealed");
  if(visible&&!revelada)revelarAnalisis(unidad);
  else if(!visible&&revelada&&!movimientoReducido.matches)reiniciarGrafico(unidad);
 });
}
let revisionPendiente=0;
function revelarAnalisisVisibles(){
 if(!revisionPendiente)revisionPendiente=requestAnimationFrame(()=>{revisionPendiente=0;revisarPagina()});
}
addEventListener("scroll",revelarAnalisisVisibles,{passive:true});
addEventListener("resize",revelarAnalisisVisibles);
document.addEventListener("toggle",revelarAnalisisVisibles,true);
if("ResizeObserver"in window)new ResizeObserver(revelarAnalisisVisibles).observe(document.body);
function mostrarAlBajar(raiz,reiniciar=false){
 // mientras la introducción tapa la página no se prepara nada: se hace al cerrarla
 if(introAbierta())return;
 raiz.querySelectorAll(APARECE).forEach(elemento=>{
  if(elemento.hasAttribute("data-aparece")&&!reiniciar)return;
  elemento.dataset.aparece="";
  ocultar(elemento,false);
 });
 enSiguienteCuadro(revelarAnalisisVisibles);
}
// para contenido que se redibuja a la vista (detalle del mapa): participa sin ocultarse primero
function seguirAlBajar(raiz){
 raiz.querySelectorAll(APARECE).forEach(elemento=>elemento.dataset.aparece="");
 revelarAnalisisVisibles();
}
function activarCategoria(id,crimeId){
 dvNav.querySelectorAll(".dg").forEach(group=>{
  const selected=group.dataset.cat===id;
  group.classList.toggle("open",selected||group.classList.contains("open"));
  const button=group.querySelector(".dgh");
  if(button)button.setAttribute("aria-expanded",String(group.classList.contains("open")));
 });
 dvNav.querySelectorAll(".di").forEach(item=>item.classList.remove("cur"));
 dvNav.querySelectorAll("[aria-current='page']").forEach(item=>item.removeAttribute("aria-current"));
 const group=dvNav.querySelector(`[data-cat="${CSS.escape(id)}"]`);
 const active=group?.querySelector(crimeId
  ?`[data-crime="${CSS.escape(crimeId)}"]`
  :".category-link");
 if(active){
  active.classList.add("cur");
  active.querySelector("a")?.setAttribute("aria-current","page");
 }
}
function paginaCategoria(id){
 const category=CATEGORIA_POR_ID.get(id);
 if(!category){
  dvMain.innerHTML='<p class="data-empty">No se encontró esa categoría en el catálogo. <a href="#delitos">Ver las categorías disponibles</a>.</p>';
  return;
 }
 activarCategoria(category.id);
 const period=periodo(category.years);
 const annualBars=category.years.map(item=>({
  label:etiquetaAnual(item.year),
  value:casos(item)
 }));
 const categoryCases=casos(category);
 const leadingCrime=[...category.crimes].sort((a,b)=>casos(b)-casos(a))[0];
 dvMain.innerHTML=`<article class="data-page">
  <header class="data-hero data-animate">
  <div class="data-hero-copy">
   <span class="data-eyebrow">${iconoCategoria(category.id)} Categoría</span>
   <h2>${htmlSeguro(category.name)}</h2>
   <p>Entre ${period.replace("–"," y ")}, esta categoría reúne ${fmtData(categoryCases)} casos según la columna casos de SIEDCO. ${leadingCrime?`${htmlSeguro(leadingCrime.name)} aporta ${porcentaje(casos(leadingCrime),categoryCases)} de ellos;`:""} el gráfico resume los casos por año y el listado permite abrir el detalle de cada delito.</p>
  </div>
  ${visualCategoria(category)}
   <div class="data-stats">
    <div><b data-count-value="${categoryCases}">0</b><span>Casos reportados</span></div>
    <div><b data-count-value="${category.crimeCount}">0</b><span>Delitos incluidos</span></div>
    <div><b data-count-value="${category.municipalityCount}">0</b><span>Municipios distintos</span></div>
   </div>
  </header>
   <section class="data-panel data-animate">
   <h3>Casos por año</h3>
     <p>Este gráfico compara la suma de casos registrada en cada año de la categoría. La altura de cada barra muestra el volumen relativo frente al año más alto del periodo y el valor superior permite revisar el total exacto. Los años parciales se identifican en la etiqueta y no deben compararse como si tuvieran doce meses.</p>
   ${graficaDatos(annualBars,item=>item.value,item=>item.label)}
   ${parrafoLectura(lecturaAnual(category.years.map(item=>({year:item.year,value:casos(item)})),`En ${category.name.toLowerCase()}, `))}
  </section>
  <section class="data-panel data-animate">
   <h3>Delitos de esta categoría</h3>
   <p>Selecciona un delito para consultar su evolución anual y mensual, además de los municipios con más casos. Cada tarjeta indica el total del delito en el periodo (la incautación de estupefacientes se mide en toneladas), de modo que puedes comparar de un vistazo cuáles aportan más casos a la categoría.</p>
   ${parrafoLectura(lecturaRanking(category.crimes.filter(casos),{valor:casos,etiqueta:item=>item.name,total:categoryCases,plural:"delitos"}))}
   <div class="data-crimes">${category.crimes.map(crime=>`<a class="data-crime" href="#delitos/${encodeURIComponent(category.id)}/${encodeURIComponent(crime.id)}">
    <span class="data-crime-image" aria-hidden="true" style="--crime-image:url('${htmlSeguro(rutaImagenDelito(crime,"miniaturas"))}')"></span><span class="data-crime-info"><b>${htmlSeguro(crime.name)}</b><small>${casos(crime)?`<span data-count-value="${casos(crime)}">0</span> casos · ${htmlSeguro(periodo(crime.years))}`:usaIncautaciones(crime)?`<span data-count-value="${toneladas(INCAUTACIONES.grams)}">0</span> toneladas incautadas`:"No se mide en casos"}</small></span><span class="data-arrow" aria-hidden="true">→</span>
   </a>`).join("")}</div>
  </section>
  <p class="data-note">Los indicadores suman la columna casos de SIEDCO. Los años parciales se identifican en las etiquetas.</p>
 </article>`;
 animarAnalisis(dvMain);
}
// ===== incautación de estupefacientes: la base la mide en gramos, aparte de los casos =====
const INCAUTACIONES=window.INDECOL_INCAUTACIONES;
const SUSTANCIAS={"COCAINA":"Cocaína","MARIHUANA":"Marihuana","BASE DE COCA":"Base de coca","BASUCO":"Basuco","HEROINA":"Heroína","SIN CLASIFICAR":"Sin clasificar"};
const toneladas=gramos=>enteroOMenor(gramos/1e6);
const usaIncautaciones=crime=>Boolean(INCAUTACIONES)&&crime.id.endsWith("incautacion-de-estupefacientes");
// el último año puede traer menos meses que la base de casos
function etiquetaIncautacion(item){
 if(item.months.length===12)return String(item.year);
 return `${item.year} · parcial (hasta ${MESES_COMPLETOS[item.months.at(-1).month-1]})`;
}
function graficaIncautacionMensual(item){
 return graficaLineas([{name:"Toneladas",values:item.months.map(mes=>toneladas(mes.grams))}],
  item.months.map(mes=>monthsData[mes.month-1]),`Toneladas incautadas por mes en ${item.year}`);
}
function lecturaIncautacionMensual(item){
 // el último mes de un año incompleto no se compara
 const parcial=item.months.length<12&&item.months.length>1;
 const orden=(parcial?item.months.slice(0,-1):[...item.months]).sort((a,b)=>b.grams-a.grams),mayor=orden[0],menor=orden.at(-1);
 const total=item.months.reduce((sum,mes)=>sum+mes.grams,0);
 return `En ${item.year} se incautaron ${fmtData(toneladas(total))} toneladas en ${item.months.length} meses, un promedio de ${fmtData(toneladas(total/item.months.length))} por mes. El mes con más cantidad fue ${MESES_COMPLETOS[mayor.month-1]} (${fmtData(toneladas(mayor.grams))} toneladas) y el de menos, ${MESES_COMPLETOS[menor.month-1]} (${fmtData(toneladas(menor.grams))}).${parcial?` Este año está incompleto, por lo que su total no es comparable con el de un año entero; ${MESES_COMPLETOS[item.months.at(-1).month-1]}, el último mes con datos, puede estar incompleto y no se incluye al buscar el mes más alto y el más bajo.`:""}`;
}
function paginaIncautaciones(category,crime){
 const datos=INCAUTACIONES,anios=datos.years,ultimo=anios.at(-1);
 const periodoDatos=`${anios[0].year}–${ultimo.year}`;
 const completos=anios.filter(item=>item.months.length===12);
 const sustancias=datos.substances.map(item=>({label:SUSTANCIAS[item.name]||item.name,value:toneladas(item.grams),grams:item.grams}));
 const departamentos=datos.departments.map(item=>({label:nombreLugar(item.name),value:toneladas(item.grams),grams:item.grams}));
 const municipios=datos.municipalities.map(item=>({label:etiquetaLugar(nombreLugar(item.name),nombreLugar(item.department)),value:toneladas(item.grams),grams:item.grams}));
 const parte=item=>porcentaje(item.grams,datos.grams);
 const mayorAnio=[...completos].sort((a,b)=>b.grams-a.grams)[0],menorAnio=[...completos].sort((a,b)=>a.grams-b.grams)[0];
 const inicial=completos[0],final=completos.at(-1),cambio=(final.grams/inicial.grams-1)*100;
 const lecturaAnios=`Entre los años completos, la mayor cantidad se incautó en ${mayorAnio.year} con ${fmtData(toneladas(mayorAnio.grams))} toneladas y la menor en ${menorAnio.year} con ${fmtData(toneladas(menorAnio.grams))}. De ${inicial.year} a ${final.year} la cantidad ${cambio>=0?"aumentó":"disminuyó"} ${fmtCambio(Math.abs(cambio))}%. ${ultimo.months.length<12?`${ultimo.year} solo incluye ${ultimo.months.length} meses y suma ${fmtData(toneladas(ultimo.grams))} toneladas.`:""}`;
 const lecturaSustancias=`${sustancias[0].label} es la sustancia con mayor cantidad incautada: ${fmtData(sustancias[0].value)} toneladas, el ${parte(sustancias[0])} del total. Le sigue la ${sustancias[1].label.toLowerCase()} con ${fmtData(sustancias[1].value)} toneladas (${parte(sustancias[1])}). ${sustancias.slice(2).map(item=>`${item.label} suma ${fmtData(item.value)} toneladas (${parte(item)}).`).join(" ")}`;
 const sumaTres=departamentos.slice(0,3).reduce((sum,item)=>sum+item.grams,0);
 const lecturaDepartamentos=`${departamentos[0].label} encabeza la lista con ${fmtData(departamentos[0].value)} toneladas, el ${parte(departamentos[0])} del total. Junto con ${departamentos[1].label} y ${departamentos[2].label} reúne el ${porcentaje(sumaTres,datos.grams)} de lo incautado.`;
 const record=datos.largest;
 dvMain.innerHTML=`<article class="data-page">
  <a class="data-back" href="#delitos/${encodeURIComponent(category.id)}">← Análisis de ${htmlSeguro(category.name)}</a>
  <header class="data-hero data-animate">
   <div class="data-hero-copy">
    <span class="data-eyebrow">${iconoCategoria(category.id)} ${htmlSeguro(category.name)}</span>
    <h2>${htmlSeguro(crime.name)}</h2>
    <p>Esta actuación se mide por la cantidad incautada, no por número de casos. Entre ${periodoDatos.replace("–"," y ")} la base suma ${fmtData(toneladas(datos.grams))} toneladas.</p>
   </div>
   ${visualDelito(category,crime)}
   <div class="data-stats">
    <div><b data-count-value="${toneladas(datos.grams)}">0</b><span>Toneladas incautadas</span></div>
    <div><b data-count-value="${datos.records}">0</b><span>Registros en la base</span></div>
    <div><b data-count-value="${crime.municipalityCount}">0</b><span>Municipios distintos</span></div>
   </div>
  </header>
  <section class="data-panel data-animate">
   <h3>Toneladas por año</h3>
   <p>Cada punto es la suma de la cantidad incautada en el año, convertida de gramos a toneladas. Refleja lo que se logró incautar, no cuánto delito hubo.</p>
   ${graficaLineas([{name:"Toneladas",values:anios.map(item=>toneladas(item.grams))}],anios.map(item=>String(item.year)),"Toneladas incautadas por año")}
   ${parrafoLectura(lecturaAnios)}
  </section>
  <section class="data-panel data-animate">
   <h3>Toneladas por sustancia</h3>
   <p>Compara el peso total incautado de cada sustancia en ${periodoDatos}. Un mismo peso de sustancias distintas no tiene el mismo significado.</p>
   ${graficaDatos(sustancias,item=>item.value,item=>`${item.label} · ${parte(item)}`,true)}
   ${parrafoLectura(lecturaSustancias)}
  </section>
  <section class="data-panel data-animate">
   <div class="data-panel-heading"><div><h3>Toneladas por mes</h3><p>Muestra cómo se repartió la cantidad incautada dentro del año elegido. Un solo operativo grande puede producir un salto.</p></div>
    <label>Año <select id="dataYear">${anios.map(item=>`<option value="${item.year}"${item===ultimo?" selected":""}>${etiquetaIncautacion(item)}</option>`).join("")}</select></label>
   </div>
   <div id="dataMonths">${graficaIncautacionMensual(ultimo)}</div>
   ${parrafoLectura(lecturaIncautacionMensual(ultimo),"dataMonthsReading")}
  </section>
  <section class="data-panel data-animate">
   <h3>Departamentos con más toneladas</h3>
   <p>Los diez departamentos con mayor peso incautado en ${periodoDatos}.</p>
   ${graficaDatos(departamentos,item=>item.value,item=>item.label,true)}
   ${parrafoLectura(lecturaDepartamentos)}
  </section>
  <section class="data-panel data-animate">
   <h3>Municipios con más toneladas</h3>
   <p>Los diez municipios con mayor peso incautado, junto a su departamento.</p>
   ${graficaDatos(municipios,item=>item.value,item=>item.label,true)}
   ${parrafoLectura(`${municipios[0].label} es el municipio con más cantidad incautada: ${fmtData(municipios[0].value)} toneladas, el ${parte(municipios[0])} del total.`)}
  </section>
  ${cajaDenuncia(crime)}
  <p class="data-note">Cantidades de la columna cantidad_incautada, en toneladas. No se suman a los casos de Indecol. El mayor registro individual es de ${fmtData(toneladas(record.grams))} toneladas de ${(SUSTANCIAS[record.substance]||record.substance).toLowerCase()} (${htmlSeguro(nombreLugar(record.department))}, ${MESES_COMPLETOS[record.month-1]} de ${record.year}).</p>
 </article>`;
 animarAnalisis(dvMain);
 const selector=document.getElementById("dataYear");
 selector.addEventListener("change",()=>{
  const elegido=anios.find(item=>item.year===Number(selector.value));
  const meses=document.getElementById("dataMonths");
  meses.innerHTML=graficaIncautacionMensual(elegido);
  escribirLectura("dataMonthsReading",lecturaIncautacionMensual(elegido));
  animarAnalisis(meses.closest(".data-animate"),true);
 });
}
function paginaDelito(categoryId,crimeId,selectedYear){
 const crime=DELITO_POR_ID.get(crimeId);
 if(!crime){
  dvMain.innerHTML=`<p class="data-empty">No se encontró ese delito en el catálogo. <a href="#delitos/${encodeURIComponent(categoryId)}">Volver a la categoría</a>.</p>`;
  return;
 }
 const category=crime.category;
 activarCategoria(category.id,crime.id);
 if(usaIncautaciones(crime)){paginaIncautaciones(category,crime);return}
 if(!casos(crime)&&crime.records){
  dvMain.innerHTML=`<article class="data-page">
  <a class="data-back" href="#delitos/${encodeURIComponent(category.id)}">← Análisis de ${htmlSeguro(category.name)}</a>
  <header class="data-hero data-animate">
   <div class="data-hero-copy">
    <span class="data-eyebrow">${iconoCategoria(category.id)} ${htmlSeguro(category.name)}</span>
    <h2>${htmlSeguro(crime.name)}</h2>
    <p>La base no reporta casos para este delito.</p>
   </div>
   ${visualDelito(category,crime)}
   <div class="data-stats">
    <div><b data-count-value="${crime.records}">0</b><span>Registros en la base</span></div>
    <div><b data-count-value="${crime.municipalityCount}">0</b><span>Municipios distintos</span></div>
   </div>
  </header>
  <section class="data-panel data-animate">
   <h3>¿Por qué no hay gráficos?</h3>
   <p>En la base final, la columna casos vale 0 en todos sus registros. Los indicadores de Indecol suman la columna casos, por eso este delito no aparece en las comparaciones.</p>
  </section>
 </article>`;
  animarAnalisis(dvMain);
  return;
 }
 const year=crime.years.find(item=>item.year===Number(selectedYear))||crime.years.at(-1);
 const annualSeries=[{
  name:"Casos",
  values:crime.years.map(casos)
 }];
 const monthItems=year?.months||[];
 const monthlySeries=[{
   name:"Casos",
   values:monthItems.map(casos),
  labels:monthItems.map(item=>monthsData[item.month-1]||item.month)
 }];
 const places=crime.municipalities.map(item=>({
  label:etiquetaLugar(item.name,item.department),
  value:casos(item)
 }));
 const placesDescription="Municipios con más casos reportados para este delito, con departamento para distinguir nombres repetidos.";
 dvMain.innerHTML=`<article class="data-page">
  <a class="data-back" href="#delitos/${encodeURIComponent(category.id)}">← Análisis de ${htmlSeguro(category.name)}</a>
  <header class="data-hero data-animate">
   <div class="data-hero-copy">
    <span class="data-eyebrow">${iconoCategoria(category.id)} ${htmlSeguro(category.name)}</span>
    <h2>${htmlSeguro(crime.name)}</h2>
    <p>Entre ${htmlSeguro(periodo(crime.years).replace("–"," y "))}, SIEDCO registra ${fmtData(casos(crime))} casos para este delito. Aquí puedes consultar su evolución anual y mensual y los municipios con más casos.</p>
   </div>
   ${visualDelito(category,crime)}
   <div class="data-stats">
    <div><b data-count-value="${casos(crime)}">0</b><span>Casos reportados</span></div>
    <div><b data-count-value="${crime.municipalityCount}">0</b><span>Municipios distintos</span></div>
   </div>
  </header>
   <section class="data-panel data-animate">
   <h3>Casos por año</h3>
    <p>La línea permite observar cómo cambia el total anual de este delito durante el periodo. Cada punto representa la suma de la columna casos para ese año; su etiqueta facilita comparar los valores. Considera que el último año puede estar incompleto y que los cambios describen reportes, no el riesgo de sufrir el delito.</p>
   ${graficaLineas(annualSeries,crime.years.map(item=>String(item.year)),"Evolución anual de casos")}
   ${parrafoLectura(lecturaAnual(crime.years.map(item=>({year:item.year,value:casos(item)}))))}
  </section>
  <section class="data-panel data-animate">
   <div class="data-panel-heading"><div><h3>Casos por mes</h3><p>Este gráfico desglosa el año elegido en meses y muestra la suma mensual de casos. Úsalo para comparar la distribución dentro de ese año; no representa una predicción ni explica por sí solo las causas de las variaciones.</p></div>
    <label>Año <select id="dataYear">${crime.years.map(item=>`<option value="${item.year}"${item.year===year?.year?" selected":""}>${etiquetaAnual(item.year)}</option>`).join("")}</select></label>
   </div>
   <div id="dataMonths">${graficaLineas(monthlySeries,monthItems.map(item=>monthsData[item.month-1]||item.month),"Casos por mes")}</div>
   ${parrafoLectura(lecturaMensual(monthItems,year?.year),"dataMonthsReading")}
  </section>
  ${seccionMismoPeriodoDelito(crime)}
  ${seccionPerfil(crime)}
  <section class="data-panel data-animate">
   <h3>Casos por municipio</h3>
   <p>${placesDescription} Las barras facilitan comparar los municipios incluidos en el catálogo, y los valores a la derecha muestran los casos contabilizados. Revisa también el departamento indicado junto al municipio, pues algunos nombres se repiten en distintas zonas.</p>
   ${graficaDatos(places,item=>item.value,item=>item.label,true)}
   ${parrafoLectura(lecturaRanking(places,{valor:item=>item.value,etiqueta:item=>item.label,total:casos(crime),plural:"municipios"}))}
  </section>
  ${seccionTasasDelito(crime)}
  ${cajaDenuncia(crime)}
  <p class="data-note">Este análisis suma la columna casos de SIEDCO. Los años parciales se identifican en las etiquetas.</p>
 </article>`;
 animarAnalisis(dvMain);
 activarPerfil(crime);
 const yearSelect=document.getElementById("dataYear");
 yearSelect.addEventListener("change",()=>{
  const selected=crime.years.find(item=>item.year===Number(yearSelect.value));
  const values=selected?.months||[];
  const months=document.getElementById("dataMonths");
  months.innerHTML=graficaLineas(
   [{name:"Casos",values:values.map(casos)}],
   values.map(item=>monthsData[item.month-1]||item.month),
   "Casos por mes"
  );
  escribirLectura("dataMonthsReading",lecturaMensual(values,selected?.year));
  animarAnalisis(months.closest(".data-animate"),true);
 });
}
const totalAnual=new Map();
CATALOGO.categories.forEach(category=>category.years.forEach(item=>{
 totalAnual.set(item.year,(totalAnual.get(item.year)||0)+casos(item));
}));
const porcentaje=(valor,total)=>{
 if(!total)return"0%";
 const share=valor/total*100;
 // al redondear, una parte pequeña no puede verse como 0% ni una incompleta como 100%
 return share>0&&share<.5?"<1%":share<100&&share>=99.5?">99%":`${Math.round(share)}%`;
};
// ===== lecturas: párrafos que describen cada gráfico con las cifras que muestra =====
const MESES_COMPLETOS=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const fmtEntero=value=>fmtData(Math.round(value));
const fmtCambio=value=>value>0&&value<.5?"menos de 1":fmtEntero(value);
const listaHumana=items=>items.length<2?items.join(""):`${items.slice(0,-1).join(", ")} y ${items.at(-1)}`;
// separa en frases sin cortar en "D.C.", "art." ni en los puntos de las cifras
const dividirFrases=texto=>String(texto).trim().split(/(?<=\.)(?<!D\.C\.)(?<!\bart\.)\s+(?=[A-ZÁÉÍÓÚÑ¿0-9])|(?<=D\.C\.)\s+(?=(?:Le|Los|Las|La|El|En|Entre|Por|Su|Este|De)\s)/);
function puntosLectura(texto,titulo="Lectura de los datos."){
 const frases=dividirFrases(texto),corte=frases.length>3?2:frases.length;
 const lista=items=>`<ul class="puntos">${items.map(frase=>`<li>${htmlSeguro(frase)}</li>`).join("")}</ul>`;
 return `<b>${titulo}</b>${lista(frases.slice(0,corte))}${frases.length>corte?`<details class="ver-mas"><summary>Ver más</summary>${lista(frases.slice(corte))}</details>`:""}`;
}
const parrafoLectura=(texto,id="")=>`<div class="chart-reading"${id?` id="${id}"`:""}>${puntosLectura(texto)}</div>`;
function escribirLectura(id,texto){
 const elemento=document.getElementById(id);
 if(elemento)elemento.innerHTML=puntosLectura(texto);
}
function lecturaRanking(items,{valor,etiqueta,total,plural,contexto=""}){
 const datos=items.map(item=>({nombre:etiqueta(item),valor:valor(item)}))
  .filter(item=>item.valor>0).sort((a,b)=>b.valor-a.valor);
 if(!datos.length)return"No hay casos para describir en esta selección.";
 const suma=datos.reduce((acc,item)=>acc+item.valor,0);
 const base=total||suma;
 const [primero,segundo,tercero]=datos;
 const partes=[`${contexto}${primero.nombre} ocupa el primer lugar con ${fmtData(primero.valor)} casos, el ${porcentaje(primero.valor,base)} del total.`];
 if(segundo)partes.push(`Le sigue ${segundo.nombre}, con ${fmtData(segundo.valor)} casos (${porcentaje(segundo.valor,base)})${primero.valor>=segundo.valor*1.5?`; el primer lugar lo supera en ${fmtEntero((primero.valor/segundo.valor-1)*100)}%`:""}.`);
 if(tercero){
  const top3=primero.valor+segundo.valor+tercero.valor;
  partes.push(`Los tres primeros lugares, completados por ${tercero.nombre}, reúnen ${porcentaje(top3,base)} de los casos.`);
 }
 if(datos.length>3){
  const ultimo=datos.at(-1);
  partes.push(`En el otro extremo del gráfico, ${ultimo.nombre} suma ${fmtData(ultimo.valor)} casos (${porcentaje(ultimo.valor,base)}).`);
 }
 if(total&&suma<total)partes.push(`Los ${datos.length} ${plural} visibles representan ${porcentaje(suma,total)} del total de la selección.`);
 return partes.join(" ");
}
function lecturaAnual(puntos,contexto=""){
 const validos=puntos.filter(item=>Number.isFinite(item.value));
 if(!validos.some(item=>item.value>0))return"No hay casos anuales para describir en esta selección.";
 const completos=validos.filter(item=>periodosCompletos.has(item.year));
 const base=completos.length?completos:validos;
 const maximo=base.reduce((a,b)=>b.value>a.value?b:a);
 const minimo=base.reduce((a,b)=>b.value<a.value?b:a);
 const promedio=base.reduce((acc,item)=>acc+item.value,0)/base.length;
 const apertura=completos.length?"entre los años completos":"en los años disponibles";
 // primero la tendencia (la conclusión), luego el máximo, el mínimo y el promedio
 const partes=[];
 const primero=completos[0],ultimo=completos.at(-1);
 if(completos.length>=2&&primero.value){
  const cambio=(ultimo.value-primero.value)/primero.value*100;
  const tendencia=`de ${primero.year} a ${ultimo.year} los casos ${cambio>=0?"aumentaron":"disminuyeron"} ${fmtCambio(Math.abs(cambio))}%, al pasar de ${fmtData(primero.value)} a ${fmtData(ultimo.value)}.`;
  partes.push(contexto?`${contexto}${tendencia}`:`${tendencia[0].toUpperCase()}${tendencia.slice(1)}`);
  partes.push(`El año completo con más casos fue ${maximo.year} (${fmtData(maximo.value)}) y el de menos, ${minimo.year} (${fmtData(minimo.value)}); el promedio es de ${fmtEntero(promedio)} casos por año.`);
 }else partes.push(`${contexto||apertura[0].toUpperCase()}${contexto?apertura:apertura.slice(1)}, el máximo se registró en ${maximo.year} con ${fmtData(maximo.value)} casos y el mínimo en ${minimo.year} con ${fmtData(minimo.value)}; el promedio es de ${fmtEntero(promedio)} casos por año.`);
 const parcial=validos.find(item=>anioParcial(item.year));
 if(parcial){
  const meses=coberturaAnual.get(parcial.year)?.monthsAvailable.length||12;
  const ultimoMes=MESES_COMPLETOS[(coberturaAnual.get(parcial.year)?.monthsAvailable.at(-1)||12)-1];
  partes.push(`${parcial.year} solo incluye datos hasta ${ultimoMes} (${meses} meses, el último incompleto): suma ${fmtData(parcial.value)} casos y no es comparable con un año completo.`);
 }
 return partes.join(" ");
}
function lecturaMensual(meses,year){
 const datos=meses.map(item=>({nombre:MESES_COMPLETOS[item.month-1]||String(item.month),valor:casos(item)}));
 const total=datos.reduce((acc,item)=>acc+item.valor,0);
 if(!total)return`No hay casos mensuales para ${year}.`;
 // el último mes de un año incompleto no se compara
 const parcial=anioParcial(year)&&datos.length>1,comparables=parcial?datos.slice(0,-1):datos;
 const maximo=comparables.reduce((a,b)=>b.valor>a.valor?b:a);
 const minimo=comparables.reduce((a,b)=>b.valor<a.valor?b:a);
 const partes=[`En ${year} se suman ${fmtData(total)} casos en ${datos.length} meses, con un promedio de ${fmtEntero(total/datos.length)} por mes.`,
  `El mes con más casos fue ${maximo.nombre} (${fmtData(maximo.valor)}, ${porcentaje(maximo.valor,total)} del año) y el de menos, ${minimo.nombre} (${fmtData(minimo.valor)}).`];
 if(minimo.valor)partes.push(`La diferencia entre ambos meses es de ${fmtData(maximo.valor-minimo.valor)} casos, es decir, el mes más alto supera al más bajo en ${fmtCambio((maximo.valor/minimo.valor-1)*100)}%.`);
 if(parcial)partes.push(`Este año aún está incompleto, por lo que su total no es comparable con el de un año entero; ${datos.at(-1).nombre}, el último mes con datos, puede estar incompleto y no se incluye al buscar el mes más alto y el más bajo.`);
 return partes.join(" ");
}
function renderHomeInsight(){
 const leadingCrime=[...DELITOS_DATA].sort((a,b)=>casos(b)-casos(a))[0];
 if(!leadingCrime)return;
 const total=CATALOGO.totalCases;
 const periodoTotal=`${CATALOGO.years[0]}–${CATALOGO.years.at(-1)}`;
 const share=porcentaje(casos(leadingCrime),total);
 const rankingDelitos=[...DELITOS_DATA].sort((a,b)=>casos(b)-casos(a));
 const [,segundoDelito,tercerDelito]=rankingDelitos;
 const anioPico=[...leadingCrime.years].filter(item=>periodosCompletos.has(item.year)).sort((a,b)=>casos(b)-casos(a))[0];
 const unoDeCada=casos(leadingCrime)?Math.round(total/casos(leadingCrime)):0;
 const insightValue=document.getElementById("homeInsightValue");
 insightValue.dataset.countValue=casos(leadingCrime);
 insightValue.textContent=fmtData(casos(leadingCrime));
 document.getElementById("homeInsightLabel").textContent=`casos de ${leadingCrime.name.toLowerCase()}`;
 document.getElementById("homeInsightFootnote").textContent=
  `${share} de los ${fmtData(total)} casos de la base · ${periodoTotal}`;
 document.getElementById("homeInsightText").textContent=
  `${leadingCrime.name} es el delito con más casos de la base SIEDCO: suma ${fmtData(casos(leadingCrime))} entre ${CATALOGO.years[0]} y ${CATALOGO.years.at(-1)}, cerca de 1 de cada ${unoDeCada} casos registrados.${anioPico?` Su año completo más alto fue ${anioPico.year}, con ${fmtData(casos(anioPico))} casos.`:""}${segundoDelito&&tercerDelito?` Lo siguen ${segundoDelito.name} (${fmtData(casos(segundoDelito))}) y ${tercerDelito.name} (${fmtData(casos(tercerDelito))}).`:""}`;
 const rankingCategorias=[...CATALOGO.categories].sort((a,b)=>casos(b)-casos(a));
 const leadingCategory=rankingCategorias[0];
 const top3Categorias=rankingCategorias.slice(0,3);
 const top5Delitos=rankingDelitos.slice(0,5).reduce((acc,item)=>acc+casos(item),0);
 document.getElementById("projectOverview").textContent=
  `En el periodo ${periodoTotal}, la base reúne ${fmtData(total)} casos y registra ${CATALOGO.crimeCount} delitos en ${CATALOGO.categoryCount} categorías (la incautación de estupefacientes se mide aparte, en toneladas). ${leadingCategory.name} es la categoría más numerosa, con ${fmtData(casos(leadingCategory))} casos (${porcentaje(casos(leadingCategory),total)} del total), y junto con ${listaHumana(top3Categorias.slice(1).map(item=>item.name))} concentra ${porcentaje(top3Categorias.reduce((acc,item)=>acc+casos(item),0),total)} de los registros. En el detalle por delito, ${leadingCrime.name} encabeza la lista con ${fmtData(casos(leadingCrime))} casos (${share}), y los cinco delitos más frecuentes suman ${porcentaje(top5Delitos,total)} de la base. Estas participaciones describen cómo se distribuyen los reportes; no son una probabilidad individual ni una tasa de criminalidad.`;
 const anuales=[...totalAnual].sort((a,b)=>a[0]-b[0]).map(([year,value])=>({year,value}));
 const departamentos=[...departmentTotals].map(([key,value])=>({
  name:mapaDepartamentos.departments.find(item=>item.key===key)?.name||key,value
 })).sort((a,b)=>b.value-a.value);
 const top5Deptos=departamentos.slice(0,5).reduce((acc,item)=>acc+item.value,0);
 document.getElementById("projectTrend").textContent=
  `${lecturaAnual(anuales,"En el total nacional, ")} En el territorio, la información cubre ${fmtData(zonaMunicipios.size)} municipios de ${mapaDepartamentos.departments.length} departamentos: ${departamentos[0]?.name} reúne ${porcentaje(departamentos[0]?.value||0,totalTerritorialRecords)} de los casos con departamento identificado y los cinco departamentos con más casos suman ${porcentaje(top5Deptos,totalTerritorialRecords)}.`;
}
let departmentPinnedKey="";
function rangoPorSelectores(fromId,toId){
 const firstYear=CATALOGO.years[0],lastYear=CATALOGO.years.at(-1);
 const fromYear=Number(document.getElementById(fromId)?.value||firstYear);
 const toYear=Number(document.getElementById(toId)?.value||lastYear);
 return fromYear<=toYear
  ?{startYear:fromYear,endYear:toYear}
  :{startYear:toYear,endYear:fromYear};
}
function conectarRangoAnual(fromId,toId,onChange){
 const fromSelect=document.getElementById(fromId);
 const toSelect=document.getElementById(toId);
 const actualizar=()=>{
  const fromYear=Number(fromSelect.value);
  const toYear=Number(toSelect.value);
  if(fromYear>toYear){
   fromSelect.value=String(toYear);
   toSelect.value=String(fromYear);
  }
  onChange();
 };
 fromSelect.addEventListener("change",actualizar);
 toSelect.addEventListener("change",actualizar);
}
function rangoAnalisisActual(){
 return rangoPorSelectores("analysisYearFrom","analysisYearTo");
}
function rangoZonaActual(){
 return rangoPorSelectores("zoneYearFrom","zoneYearTo");
}
function registrosEnRango(years,range=rangoAnalisisActual()){
 return (years||[]).reduce((sum,item)=>
  item.year>=range.startYear&&item.year<=range.endYear?sum+casos(item):sum,0);
}
function registrosDelitoEnArea(crime,range){
 return departmentPinnedKey
  ?casosDeptoEnRango(crime,departmentPinnedKey,range)
  :registrosEnRango(crime.years,range);
}
function nombreAreaAnalisis(){
 if(!departmentPinnedKey)return"Colombia";
 return window.INDECOL_MAPA?.departments.find(item=>item.key===departmentPinnedKey)?.name||departmentPinnedKey;
}
function renderAnalisisGeneral(){
 const firstYear=CATALOGO.years[0],lastYear=CATALOGO.years.at(-1);
 const fromSelect=document.getElementById("analysisYearFrom");
 const toSelect=document.getElementById("analysisYearTo");
 const options=CATALOGO.years.map(year=>`<option value="${year}">${year}${anioParcial(year)?" · parcial":""}</option>`).join("");
 if(fromSelect&&!fromSelect.options.length){fromSelect.innerHTML=options;fromSelect.value=String(firstYear)}
 if(toSelect&&!toSelect.options.length){toSelect.innerHTML=options;toSelect.value=String(lastYear)}
 const {startYear,endYear}=rangoAnalisisActual();
 const inRange=year=>year>=startYear&&year<=endYear;
 const range={startYear,endYear};
 const area=nombreAreaAnalisis();
 document.getElementById("analysisEyebrow").textContent=
  `Lectura territorial · SIEDCO ${startYear}–${endYear}`;
 document.getElementById("analysisScopeTitle").textContent=
  departmentPinnedKey?`Análisis de ${area}`:"Análisis de Colombia";
 document.getElementById("analysisIntro").textContent=
  departmentPinnedKey
   ?`Explora los casos de ${area} entre ${startYear} y ${endYear}. Compara categorías, delitos y cambios anuales para este territorio.`
   :`Compara categorías, delitos y años en el panorama nacional según los casos reportados. Selecciona un departamento para enfocar los resultados.`;
 const crimeRank=DELITOS_DATA.map(crime=>({...crime,filteredRecords:registrosDelitoEnArea(crime,range)}))
  .sort((a,b)=>b.filteredRecords-a.filteredRecords);
 const categoryRank=CATALOGO.categories.map(category=>({
  ...category,
  filteredRecords:category.crimes.reduce((sum,crime)=>{
   const data=DELITO_POR_ID.get(crime.id);
   return sum+(data?registrosDelitoEnArea(data,range):0);
  },0)
 })).sort((a,b)=>b.filteredRecords-a.filteredRecords);
 const filteredTotal=crimeRank.reduce((sum,crime)=>sum+crime.filteredRecords,0);
 const leadingCategory=categoryRank.find(item=>item.filteredRecords>0);
 const leadingCrime=crimeRank.find(item=>item.filteredRecords>0);
 const reportedCrimes=DELITOS_DATA.filter(crime=>departmentPinnedKey
  ?deptoConRegistros(crime,departmentPinnedKey,range)
  :conRegistros(crime.years,range)).length;
 const crimesWithCases=crimeRank.filter(item=>item.filteredRecords>0).length;
 const years=[...totalAnual].sort((a,b)=>a[0]-b[0]);
 const selectedYears=years.filter(([year])=>inRange(year));
 const annualFiltered=selectedYears.map(([year,records])=>[
  year,
  departmentPinnedKey
   ?DELITOS_DATA.reduce((sum,crime)=>sum+registrosDelitoEnArea(crime,{startYear:year,endYear:year}),0)
   :records
 ]);
 const completeYears=annualFiltered.filter(([year])=>periodosCompletos.has(year));
 const lastCompleteYear=completeYears.at(-1);
 const previousYear=completeYears.at(-2);
 const change=previousYear&&lastCompleteYear[1]
  ?(lastCompleteYear[1]-previousYear[1])/previousYear[1]*100:null;
 const changeText=change===null?"No hay dos años completos para comparar."
  :`En ${area}, entre ${previousYear[0]} y ${lastCompleteYear[0]}, los casos ${change>=0?"aumentaron":"disminuyeron"} ${fmtCambio(Math.abs(change))}% (${fmtData(previousYear[1])} a ${fmtData(lastCompleteYear[1])}).`;
 document.getElementById("analysisFindings").innerHTML=[
  {label:"Cobertura filtrada",value:`${reportedCrimes} delitos`,detail:`${area} · ${startYear}–${endYear} · ${fmtData(filteredTotal)} casos${reportedCrimes>crimesWithCases?" · estupefacientes en toneladas":""}`},
  {label:"Mayor volumen por categoría",value:leadingCategory?.name||"—",detail:`${porcentaje(leadingCategory?.filteredRecords||0,filteredTotal)} del total filtrado`},
  {label:"Delito con más casos",value:leadingCrime?.name||"—",detail:`${porcentaje(leadingCrime?.filteredRecords||0,filteredTotal)} del total filtrado`},
  {label:"Cambio anual",value:textoVariacion(change),detail:changeText}
 ].map(item=>`<article class="finding-card"><span>${htmlSeguro(item.label)}</span><strong>${htmlSeguro(item.value)}</strong><small>${htmlSeguro(item.detail)}</small></article>`).join("");
 const fewestCrimes=[...crimeRank].filter(crime=>crime.filteredRecords>0).reverse().slice(0,3);
 document.getElementById("analysisLowCrimes").textContent=fewestCrimes.length
  ?`En ${area}, los delitos con menos casos entre ${startYear} y ${endYear} son ${fewestCrimes.map(crime=>`${crime.name} (${fmtData(crime.filteredRecords)}; categoría: ${crime.category.name})`).join("; ")}.`
  :`No hay casos reportados para ${area} en el periodo ${startYear}–${endYear}.`;
 document.getElementById("analysisFilterSummary").textContent=
  `Mostrando ${area} · ${startYear}–${endYear}; la comparación anual usa solo años completos.`;
 document.getElementById("analysisCategoriesDescription").textContent=
  `El anillo reparte los ${fmtData(filteredTotal)} casos del filtro entre las categorías con actividad. El tamaño de cada segmento corresponde a su participación porcentual y la leyenda indica tanto el porcentaje como el total de casos; así puedes identificar qué temas concentran más reportes en ${area}. La porción en amarillo es la categoría con más casos.`;
 document.getElementById("analysisCrimesDescription").textContent=
  `Estas barras ordenan los diez delitos con mayor número de casos en ${area} entre ${startYear} y ${endYear}. La longitud compara cada delito con el valor más alto del listado y la cifra al final conserva el conteo exacto; el porcentaje de la etiqueta indica su peso sobre el total filtrado.`;
 document.getElementById("analysisYearsDescription").textContent=
  `La línea resume la evolución temporal de los casos para el territorio y periodo seleccionados: cada punto corresponde a un año y su etiqueta muestra la suma registrada. La dirección de la línea ayuda a localizar aumentos o descensos, pero no explica sus causas. El año parcial se señala y debe compararse con cautela.`;
 const nationalRangeTotal=selectedYears.reduce((sum,[,records])=>sum+records,0);
 const activeCategories=categoryRank.filter(item=>item.filteredRecords>0).length;
 const completeInRange=selectedYears.filter(([year])=>periodosCompletos.has(year)).length;
 document.getElementById("analysisScopeNote").textContent=
  `La consulta actual abarca ${selectedYears.length} ${selectedYears.length===1?"año":"años"} (${completeInRange} ${completeInRange===1?"completo":"completos"}), suma ${fmtData(filteredTotal)} casos en ${activeCategories} categorías y registra ${textoDelitos(reportedCrimes,crimesWithCases)}${departmentPinnedKey?`, equivalentes al ${porcentaje(filteredTotal,nationalRangeTotal)} de los ${fmtData(nationalRangeTotal)} casos del país en el mismo periodo`:""}.`;
 document.getElementById("analysisDataQuality").textContent=
  `Cómo se calculan las cifras: cada valor es la suma de la columna casos de SIEDCO para el territorio y los años elegidos. Los porcentajes se calculan sobre el total de esa misma selección, el cambio anual compara únicamente años de doce meses y ${CATALOGO.yearCoverage?.at(-1)?.complete===false?`${CATALOGO.yearCoverage.at(-1).year} se muestra como año parcial`:"todos los años están completos"}. Los totales son conteos absolutos y un territorio más poblado tiende a acumular más casos; para comparar lugares de distinto tamaño usa las tasas por cada 100.000 habitantes.`;
 const categoriesFiltered=categoryRank.filter(item=>item.filteredRecords>0);
 const crimesFiltered=crimeRank.filter(item=>item.filteredRecords>0);
 const yearlyFiltered=annualFiltered.map(([year,records])=>({label:String(year),value:records}));
 const latestAvailable=CATALOGO.yearCoverage?.at(-1);
 const incompleteYearNote=latestAvailable&&!latestAvailable.complete&&inRange(latestAvailable.year)
  ?` ${latestAvailable.year} es parcial: hay datos de ${latestAvailable.monthsAvailable.length} meses, hasta ${MESES_COMPLETOS[latestAvailable.monthsAvailable.at(-1)-1]||"el último mes disponible"} (ese último mes está incompleto).`
  :"";
 const yearlyPanel=document.getElementById("analysisYears");
 document.getElementById("analysisCategories").innerHTML=graficaAnillo(
  categoriesFiltered,
  item=>item.filteredRecords,
  item=>item.name,
  `Participación de las categorías en ${area}`
 );
 document.getElementById("analysisCrimes").innerHTML=graficaDatos(
  crimesFiltered.slice(0,10),
  item=>item.filteredRecords,
  item=>`${item.name} · ${porcentaje(item.filteredRecords,filteredTotal)}`,
  true
 );
 yearlyPanel.innerHTML=graficaLineas(
  [{name:"Casos",values:yearlyFiltered.map(item=>item.value)}],
  yearlyFiltered.map(item=>item.label),
  `Evolución anual de casos en ${area}`
 );
 const yearNote=document.createElement("p");
 yearNote.className="data-note";
 yearNote.textContent=`${changeText}${incompleteYearNote} Los porcentajes se calculan sobre los casos del periodo seleccionado.`;
 yearlyPanel.append(yearNote);
 escribirLectura("analysisCategoriesReading",lecturaRanking(categoriesFiltered,{
  valor:item=>item.filteredRecords,etiqueta:item=>item.name,total:filteredTotal,plural:"categorías",contexto:`En ${area}, `
 })+` ${activeCategories<CATALOGO.categoryCount?`${CATALOGO.categoryCount-activeCategories} de las ${CATALOGO.categoryCount} categorías no registran casos en esta selección.`:`Las ${CATALOGO.categoryCount} categorías tienen casos en esta selección.`}`);
 escribirLectura("analysisCrimesReading",lecturaRanking(crimesFiltered.slice(0,10),{
  valor:item=>item.filteredRecords,etiqueta:item=>item.name,total:filteredTotal,plural:"delitos"
 })+(crimesFiltered.length>10?` Los otros ${crimesFiltered.length-10} delitos con casos aportan ${porcentaje(crimesFiltered.slice(10).reduce((sum,item)=>sum+item.filteredRecords,0),filteredTotal)}.`:"")+(reportedCrimes>crimesWithCases?" La incautación de estupefacientes no entra en este ranking porque se mide en toneladas.":""));
 escribirLectura("analysisYearsReading",lecturaAnual(annualFiltered.map(([year,value])=>({year,value})),`En ${area}, `));
 resumenAnalisis={area,startYear,endYear,filteredTotal,nationalRangeTotal,categoryRank,crimeRank,annualFiltered,change,lastCompleteYear,previousYear};
 ["analysisCategories","analysisCrimes","analysisYears"].forEach(id=>{
  const panel=document.getElementById(id).closest(".data-panel");
  if(panel)animarAnalisis(panel,true);
 });
}
let resumenAnalisis=null;
// Párrafo principal del análisis y lectura del mapa: usa los totales departamentales ya calculados.
function renderAnalisisNarrativa(){
 const resumen=resumenAnalisis;
 if(!resumen)return;
 const {area,startYear,endYear,filteredTotal,nationalRangeTotal,categoryRank,crimeRank,annualFiltered,change,lastCompleteYear,previousYear}=resumen;
 const narrative=document.getElementById("analysisNarrative");
 const mapReading=document.getElementById("analysisMapReading");
 if(!filteredTotal){
  narrative.textContent=`No hay casos reportados para ${area} entre ${startYear} y ${endYear}. Prueba con otro periodo o vuelve al panorama nacional.`;
  if(mapReading)mapReading.innerHTML="";
  return;
 }
 const categorias=categoryRank.filter(item=>item.filteredRecords>0);
 const delitos=crimeRank.filter(item=>item.filteredRecords>0);
 const top3Cat=categorias.slice(0,3);
 const top5Del=delitos.slice(0,5).reduce((sum,item)=>sum+item.filteredRecords,0);
 const completos=annualFiltered.filter(([year])=>periodosCompletos.has(year));
 const promedio=completos.length?completos.reduce((sum,[,value])=>sum+value,0)/completos.length:0;
 const pico=[...completos].sort((a,b)=>b[1]-a[1])[0];
 const departamentos=[...departmentTotals].map(([key,value])=>({key,value,
  name:mapaDepartamentos.departments.find(item=>item.key===key)?.name||key
 })).filter(item=>item.value>0).sort((a,b)=>b.value-a.value);
 const partes=[];
 partes.push(departmentPinnedKey
  ?`Entre ${startYear} y ${endYear}, ${area} acumula ${fmtData(filteredTotal)} casos, el ${porcentaje(filteredTotal,nationalRangeTotal)} del total nacional del mismo periodo${(()=>{const puesto=departamentos.findIndex(item=>item.key===departmentPinnedKey);return puesto>=0?`, lo que lo ubica en el puesto ${puesto+1} de ${departamentos.length} departamentos por volumen`:""})()}.`
  :`Entre ${startYear} y ${endYear}, Colombia acumula ${fmtData(filteredTotal)} casos en la base SIEDCO.`);
 if(top3Cat.length)partes.push(`Las categorías con más casos son ${listaHumana(top3Cat.map(item=>`${item.name.toLowerCase()} (${porcentaje(item.filteredRecords,filteredTotal)})`))}; juntas representan ${porcentaje(top3Cat.reduce((sum,item)=>sum+item.filteredRecords,0),filteredTotal)} de la selección.`);
 if(delitos[0])partes.push(`Por delito, ${delitos[0].name} lidera con ${fmtData(delitos[0].filteredRecords)} casos (${porcentaje(delitos[0].filteredRecords,filteredTotal)}) y los cinco delitos más frecuentes suman ${porcentaje(top5Del,filteredTotal)} del total, de modo que una parte importante de los reportes se concentra en pocos tipos de delito.`);
 if(pico)partes.push(`El año completo con más casos fue ${pico[0]} (${fmtData(pico[1])}) y el promedio de los años completos es de ${fmtEntero(promedio)} casos por año.`);
 if(change!==null)partes.push(`En la comparación más reciente, de ${previousYear[0]} a ${lastCompleteYear[0]}, el volumen ${change>=0?"creció":"se redujo"} ${fmtCambio(Math.abs(change))}%.`);
 narrative.innerHTML=puntosLectura(partes.join(" "),"Resumen del periodo.");
 if(mapReading){
  const top5=departamentos.slice(0,5);
  const sumaTop5=top5.reduce((sum,item)=>sum+item.value,0);
  const ultimo=departamentos.at(-1);
  mapReading.innerHTML=departamentos.length?puntosLectura(`Entre ${startYear} y ${endYear}, ${departamentos[0].name} es el departamento con más casos: ${fmtData(departamentos[0].value)}, el ${porcentaje(departamentos[0].value,totalTerritorialRecords)} de los casos con departamento identificado. Los cinco primeros (${listaHumana(top5.map(item=>item.name))}) suman ${porcentaje(sumaTop5,totalTerritorialRecords)}, mientras que ${ultimo.name} registra el menor volumen, con ${fmtData(ultimo.value)} casos. ${mapaPorTasa()?"El mapa está coloreado por tasa: sus tonos azules más oscuros son los territorios con más casos para su población.":"Los tonos azules más oscuros del mapa corresponden a estos territorios de mayor volumen absoluto."}`):"";
 }
}
function actualizarAnalisisCompleto(){
 renderAnalisisGeneral();
 renderDepartmentMap();
 renderDepartmentComparison();
 renderAnalisisNarrativa();
 renderAnalisisMejoras();
}
function consejoPrevencion(crimeName){
 const name=norm(crimeName);
 if(name.includes("hurto"))return"Cuida tus pertenencias, procura usar rutas concurridas y evita compartir en público información sobre tus recorridos o bienes.";
 if(name.includes("informatic")||name.includes("estafa")||name.includes("autor"))return"Verifica la identidad de quien te contacta, evita abrir enlaces inesperados y activa la verificación en dos pasos en tus cuentas.";
 if(name.includes("violencia")||name.includes("lesion")||name.includes("amenaza"))return"Si hay riesgo inmediato, aléjate a un lugar seguro y contacta a las autoridades o a una persona de confianza. No enfrentes a quien te amenaza.";
 if(name.includes("extors")||name.includes("secuestro")||name.includes("trata"))return"No compartas datos personales ni consignes dinero ante amenazas; conserva los mensajes y busca apoyo de las autoridades.";
 if(name.includes("transito"))return"Planea el trayecto, respeta las señales y usa elementos de protección. Si ocurre un siniestro, prioriza la atención de las personas.";
 return"Infórmate sobre los canales locales de denuncia y apoyo. Si estás en peligro inmediato, busca un lugar seguro y comunícate con las autoridades.";
}
function departmentKey(value){
 let clave=clavesDepartamento.get(value);
 if(clave===undefined){
  const limpio=norm(String(value||"").trim()).replace(/[.,]/g,"");
  clave=limpio==="guajira"?"la guajira":limpio;
  clavesDepartamento.set(value,clave);
 }
 return clave;
}
// casos y registros de cada delito por departamento y año, sumados una sola vez
let sumasDepartamento=null;
function indiceDepartamentos(){
 if(sumasDepartamento)return sumasDepartamento;
 sumasDepartamento=new Map(DELITOS_DATA.map(crime=>{
  const porClave=new Map();
  (crime.municipalityData||[]).forEach(item=>{
   const clave=departmentKey(item.department);
   let anios=porClave.get(clave);
   if(!anios)porClave.set(clave,anios=new Map());
   (item.years||[]).forEach(dato=>{
    let suma=anios.get(dato.year);
    if(!suma)anios.set(dato.year,suma={casos:0,registros:0});
    suma.casos+=casos(dato);
    suma.registros+=dato.records||0;
   });
  });
  return[crime.id,porClave];
 }));
 return sumasDepartamento;
}
function casosDeptoEnRango(crime,clave,range){
 let total=0;
 indiceDepartamentos().get(crime.id)?.get(clave)?.forEach((suma,year)=>{
  if(year>=range.startYear&&year<=range.endYear)total+=suma.casos;
 });
 return total;
}
function deptoConRegistros(crime,clave,range){
 for(const[year,suma]of indiceDepartamentos().get(crime.id)?.get(clave)||[]){
  if(year>=range.startYear&&year<=range.endYear&&suma.registros>0)return true;
 }
 return false;
}
const REGIONES_COLOMBIA=[
 {id:"andina",name:"Andina",departments:["ANTIOQUIA","BOGOTA D.C","BOYACA","CALDAS","CUNDINAMARCA","HUILA","NORTE DE SANTANDER","QUINDIO","RISARALDA","SANTANDER","TOLIMA"]},
 {id:"caribe",name:"Caribe",departments:["ATLANTICO","BOLIVAR","CESAR","CORDOBA","GUAJIRA","MAGDALENA","SUCRE"]},
 {id:"pacifica",name:"Pacífica",departments:["CAUCA","CHOCO","NARINO","VALLE DEL CAUCA"]},
 {id:"orinoquia",name:"Orinoquía",departments:["ARAUCA","CASANARE","META","VICHADA"]},
 {id:"amazonia",name:"Amazonía",departments:["AMAZONAS","CAQUETA","GUAINIA","GUAVIARE","PUTUMAYO","VAUPES"]},
 {id:"insular",name:"Insular",departments:["SAN ANDRES"]}
];
const REGION_POR_DEPTO=new Map(REGIONES_COLOMBIA.flatMap(region=>
 region.departments.map(department=>[departmentKey(department),region.id])
));
const TODAS_ZONAS="__all__";
const zonaMunicipios=new Map(),zonaDepartamentos=new Map();
function acumularAnios(totals,years){
 (years||[]).forEach(item=>totals.set(item.year,(totals.get(item.year)||0)+casos(item)));
}
function sumarAniosEnRango(totals,range){
 let total=0;
 totals.forEach((records,year)=>{
  if(year>=range.startYear&&year<=range.endYear)total+=records;
 });
 return total;
}
DELITOS_DATA.forEach(crime=>(crime.municipalityData||[]).forEach(item=>{
 const department=String(item.department||"").trim()||"Departamento no especificado";
 const name=String(item.name||"").trim();
 const region=item.region||REGION_POR_DEPTO.get(departmentKey(department))||"sin-region";
 if(["","no reportado","nan","none"].includes(norm(department)))return;
 if(["","no reportado","nan","none"].includes(norm(name))){
  const departmentId=departmentKey(department);
  const departmentValue=zonaDepartamentos.get(departmentId)||{
   name:departmentId==="guajira"||departmentId==="la guajira"?"La Guajira":department,
   region,
   records:0
  };
  if(departmentValue.region!==region){
   throw new Error(`SIEDCO asigna más de una región al departamento ${department}.`);
  }
  departmentValue.records+=casos(item);
  zonaDepartamentos.set(departmentId,departmentValue);
  return;
 }
 const municipalityKey=`${norm(department)}|${norm(name)}`;
 const municipality=zonaMunicipios.get(municipalityKey)||{
  department,name,region,records:0,annualRecords:new Map()
 };
 if(municipality.region!==region){
  throw new Error(`SIEDCO asigna más de una región a ${name}, ${department}.`);
 }
 municipality.records+=casos(item);
 acumularAnios(municipality.annualRecords,item.years);
 zonaMunicipios.set(municipalityKey,municipality);
 const departmentId=departmentKey(department);
 const departmentValue=zonaDepartamentos.get(departmentId)||{
   name:departmentId==="guajira"||departmentId==="la guajira"?"La Guajira":department,
   region,
   records:0
 };
 if(departmentValue.region!==region){
   throw new Error(`SIEDCO asigna más de una región al departamento ${department}.`);
 }
 departmentValue.records+=casos(item);
 zonaDepartamentos.set(departmentId,departmentValue);
}));
const zoneRegion=document.getElementById("zoneRegion");
const zoneMunicipality=document.getElementById("zoneMunicipality");
const zoneDepartment=document.getElementById("zoneDepartment");
const zoneYearFrom=document.getElementById("zoneYearFrom");
const zoneYearTo=document.getElementById("zoneYearTo");
function inicializarAniosZona(){
 const firstYear=CATALOGO.years[0],lastYear=CATALOGO.years.at(-1);
 const options=CATALOGO.years.map(year=>
  `<option value="${year}">${etiquetaAnual(year)}</option>`
 ).join("");
 zoneYearFrom.innerHTML=options;
 zoneYearTo.innerHTML=options;
 zoneYearFrom.value=String(firstYear);
 zoneYearTo.value=String(lastYear);
}
function renderZoneOptions(){
 const selectedRegion=zoneRegion.value||TODAS_ZONAS;
 const regions=[...REGIONES_COLOMBIA];
 if([...zonaDepartamentos.values()].some(item=>item.region==="sin-region")){
  regions.push({id:"sin-region",name:"Sin región asignada",departments:[]});
 }
 regions.sort((a,b)=>compararTexto(a.name,b.name));
 const departmentOptions=[...zonaDepartamentos.entries()]
   .filter(([,item])=>selectedRegion===TODAS_ZONAS||item.region===selectedRegion)
   .sort((a,b)=>compararTexto(a[1].name,b[1].name));
 const selectedDepartment=zoneDepartment.value||TODAS_ZONAS;
 const municipalityOptions=[...zonaMunicipios.entries()]
   .filter(([,item])=>(selectedRegion===TODAS_ZONAS||item.region===selectedRegion)
    &&(selectedDepartment===TODAS_ZONAS||departmentKey(item.department)===selectedDepartment))
   .sort((a,b)=>compararTexto(a[1].name,b[1].name)||compararTexto(a[1].department,b[1].department));
 zoneRegion.innerHTML=`<option value="${TODAS_ZONAS}">Todas las regiones</option>${regions.map(region=>`<option value="${region.id}">${region.name}</option>`).join("")}`;
 zoneRegion.value=selectedRegion;
 zoneDepartment.innerHTML=`<option value="${TODAS_ZONAS}">Todos los departamentos</option>${departmentOptions.map(([key,item])=>`<option value="${htmlSeguro(key)}">${htmlSeguro(item.name)}</option>`).join("")}`;
 if(!departmentOptions.some(([key])=>key===selectedDepartment))zoneDepartment.value=TODAS_ZONAS;
 else zoneDepartment.value=selectedDepartment;
 zoneMunicipality.innerHTML=`<option value="${TODAS_ZONAS}">Todos los municipios</option>${municipalityOptions.map(([key,item])=>`<option value="${htmlSeguro(key)}">${htmlSeguro(item.name)} · ${htmlSeguro(item.department)}</option>`).join("")}`;
 if(!municipalityOptions.some(([key])=>key===zoneMunicipality.value))zoneMunicipality.value=TODAS_ZONAS;
 renderZona();
}
function renderZona(){
 actualizarMapaZona();
 sincronizarComboMunicipio();
 const selectedRegion=zoneRegion.value;
 const selectedDepartment=zoneDepartment.value;
 const selectedMunicipality=zoneMunicipality.value;
 const range=rangoZonaActual();
 const localCrimes=[];
 const categoryTotals=new Map();
 const reportados=new Set();
 let total=0;
 DELITOS_DATA.forEach(crime=>{
   let records=0;
   const annualRecords=new Map();
   (crime.municipalityData||[]).forEach(item=>{
   const department=String(item.department||"").trim()||"Departamento no especificado";
    const region=item.region||REGION_POR_DEPTO.get(departmentKey(department))||"sin-region";
    const municipalityKey=`${norm(department)}|${norm(String(item.name||"").trim())}`;
    const matches=(selectedRegion===TODAS_ZONAS||region===selectedRegion)
     &&(selectedDepartment===TODAS_ZONAS||departmentKey(department)===selectedDepartment)
     &&(selectedMunicipality===TODAS_ZONAS||municipalityKey===selectedMunicipality);
    if(matches){
     records+=registrosEnRango(item.years,range);
     if(conRegistros(item.years,range))reportados.add(crime.id);
     acumularAnios(annualRecords,item.years);
    }
   });
   total+=records;
   localCrimes.push({name:crime.name,records,crime,annualRecords});
   if(records)categoryTotals.set(crime.category.id,(categoryTotals.get(crime.category.id)||0)+records);
 });
 localCrimes.sort((a,b)=>b.records-a.records||a.name.localeCompare(b.name,"es"));
 const topCrime=localCrimes.find(item=>item.records>0);
 const topCategory=[...categoryTotals.entries()].sort((a,b)=>b[1]-a[1])[0];
 const category=CATEGORIA_POR_ID.get(topCategory?.[0]);
 const zoneCategories=[...categoryTotals.entries()]
  .map(([id,records])=>({name:CATEGORIA_POR_ID.get(id)?.name||id,records}))
  .sort((a,b)=>b.records-a.records);
 const localMunicipalities=[...zonaMunicipios.entries()]
  .filter(([key,item])=>(selectedRegion===TODAS_ZONAS||item.region===selectedRegion)
   &&(selectedDepartment===TODAS_ZONAS||departmentKey(item.department)===selectedDepartment)
   &&(selectedMunicipality===TODAS_ZONAS||key===selectedMunicipality))
  .map(([,item])=>({
   label:etiquetaLugar(item.name,item.department),
   records:sumarAniosEnRango(item.annualRecords,range)
  }))
  .filter(item=>item.records>0)
  .sort((a,b)=>b.records-a.records||a.label.localeCompare(b.label,"es"));
 // todos los municipios con casos sirven para medir la concentración; la gráfica muestra los diez primeros
 const todosMunicipios=localMunicipalities.splice(10);
 todosMunicipios.unshift(...localMunicipalities);
 const yearlyFiltered=CATALOGO.years
  .filter(year=>year>=range.startYear&&year<=range.endYear)
  .map(year=>({
   label:String(year),
   value:localCrimes.reduce((sum,crime)=>sum+(crime.annualRecords.get(year)||0),0)
  }));
 const municipality=zonaMunicipios.get(selectedMunicipality);
 const department=zonaDepartamentos.get(selectedDepartment);
 // con un municipio elegido, la tarjeta lo ubica entre los municipios de su departamento
 const municipiosTarjeta=(()=>{
  if(!municipality)return{items:localMunicipalities,
   lectura:lecturaRanking(localMunicipalities,{valor:item=>item.records,etiqueta:item=>item.label,total,plural:"municipios"})};
  const delDepartamento=[...zonaMunicipios.entries()].filter(([,item])=>item.department===municipality.department)
   .map(([key,item])=>({key,nombre:item.name,records:sumarAniosEnRango(item.annualRecords,range)}))
   .filter(item=>item.records>0)
   .sort((a,b)=>b.records-a.records||a.nombre.localeCompare(b.nombre,"es"));
  const puesto=delDepartamento.findIndex(item=>item.key===selectedMunicipality)+1;
  const visibles=puesto>10?[...delDepartamento.slice(0,9),delDepartamento[puesto-1]]:delDepartamento.slice(0,10);
  const items=visibles.map(item=>({records:item.records,
   label:`${delDepartamento.indexOf(item)+1}.º ${item.nombre}${item.key===selectedMunicipality?" (elegido)":""}`}));
  const totalDepartamento=delDepartamento.reduce((suma,item)=>suma+item.records,0);
  const lectura=puesto?[`${municipality.name} ocupa el puesto ${puesto} de ${fmtData(delDepartamento.length)} municipios con casos en ${municipality.department}, con ${fmtData(delDepartamento[puesto-1].records)} casos (${porcentaje(delDepartamento[puesto-1].records,totalDepartamento)} del departamento).`,
   puesto>1?`El primero es ${delDepartamento[0].nombre}, con ${fmtData(delDepartamento[0].records)} casos.`:`Le sigue ${delDepartamento[1]?.nombre||"ningún otro municipio"}${delDepartamento[1]?`, con ${fmtData(delDepartamento[1].records)} casos`:""}.`].join(" "):"";
  return{items,lectura};
 })();
 const whereParts=[];
 if(selectedRegion!==TODAS_ZONAS)whereParts.push(zoneRegion.selectedOptions[0]?.textContent||"");
 if(department)whereParts.push(department.name);
 if(municipality){
   if(selectedDepartment===TODAS_ZONAS)whereParts.push(municipality.department);
   whereParts.push(municipality.name);
 }
 const where=whereParts.filter(Boolean).join(" · ")||"todas las regiones";
 const conCasos=localCrimes.filter(item=>item.records>0).length;
 document.getElementById("zoneFilterSummary").textContent=
  `Mostrando ${where} · ${range.startYear}–${range.endYear}.`;
 const result=document.getElementById("zoneResult");
 const nationalTotal=CATALOGO.years.filter(year=>year>=range.startYear&&year<=range.endYear)
  .reduce((sum,year)=>sum+(totalAnual.get(year)||0),0);
 const habitantes=poblacionZona(selectedRegion,selectedDepartment,selectedMunicipality);
 const tasaZona=tasaAnual(year=>yearlyFiltered.find(item=>Number(item.label)===year)?.value||0,habitantes,range);
 const lecturaTasaZona=tasaZona===null?"":where==="todas las regiones"
  ?` Su tasa es de ${fmtTasa(tasaZona)} casos al año por cada 100.000 habitantes (${textoAniosTasa(range,habitantes)}).`
  :` Su tasa es de ${fmtTasa(tasaZona)} casos al año por cada 100.000 habitantes (${textoAniosTasa(range,habitantes)}), frente a ${fmtTasa(tasaNacional(range))} en el país.`;
 const lecturaZona=total?`${where==="todas las regiones"?"El país":where} suma ${fmtData(total)} ${total===1?"caso":"casos"} entre ${range.startYear} y ${range.endYear}${where==="todas las regiones"?"":`, el ${porcentaje(total,nationalTotal)} del total nacional del mismo periodo`}. En esta selección hay casos en ${zoneCategories.length} ${zoneCategories.length===1?"categoría":"categorías"} y ${reportados.size===1?"se registra":"se registran"} ${textoDelitos(reportados.size,conCasos)}.${lecturaTasaZona}`:"";
 result.innerHTML=`<p class="chart-reading zone-intro-reading data-animate">${lecturaZona?`<b>Resumen de la selección.</b> ${htmlSeguro(lecturaZona)}`:""}</p>
 <div class="zone-summary data-animate">
   <div><span>Casos incluidos</span><strong data-count-value="${total}">0</strong></div>
   <div><span>Casos al año por 100.000 habitantes</span>${tasaZona===null?"<strong>Sin dato</strong><small>incluye un año completo</small>":`<strong data-count-value="${redondearTasa(tasaZona)}">0</strong><small>${textoAniosTasa(range,habitantes)}</small>`}</div>
   <div><span>Categoría con más casos</span><strong>${htmlSeguro(category?.name||"Sin datos")}</strong><small>${porcentaje(topCategory?.[1]||0,total)} del total seleccionado</small></div>
   <div><span>Delito con más casos</span><strong>${htmlSeguro(topCrime?.name||"Sin datos")}</strong><small>${porcentaje(topCrime?.records||0,total)} del total seleccionado</small></div>
 </div>
 <div class="zone-charts">
 <section class="zone-subpanel data-animate"><h4>Participación por categoría</h4><p>El anillo reparte los ${fmtData(total)} casos de ${htmlSeguro(where)} entre las categorías con actividad. Cada segmento representa la proporción de esa categoría y la leyenda muestra su porcentaje y total, lo que permite comparar rápidamente la composición del territorio filtrado. La porción en amarillo es la categoría con más casos.</p>
   ${graficaAnillo(zoneCategories,item=>item.records,item=>item.name,`Participación por categoría en ${where}`)}
   ${parrafoLectura(lecturaRanking(zoneCategories,{valor:item=>item.records,etiqueta:item=>item.name,total,plural:"categorías"}))}
 </section>
 <section class="zone-subpanel data-animate">${municipality?`<h4>Municipios de ${htmlSeguro(municipality.department)} con más casos</h4><p>Ubica a ${htmlSeguro(municipality.name)} entre los municipios de su departamento, ordenados por la suma de casos del periodo elegido. El número indica el puesto; si no está entre los diez primeros, aparece al final con su puesto.</p>`
   :`<h4>Municipios con más casos</h4><p>Se muestran hasta diez municipios ordenados por la suma de casos del periodo elegido. La longitud de las barras facilita la comparación y el valor junto a cada nombre indica el total; el departamento se incluye para distinguir municipios homónimos.</p>`}
   ${graficaDatos(municipiosTarjeta.items,item=>item.records,item=>item.label,true)}
   ${parrafoLectura(municipiosTarjeta.lectura)}
   ${concentracionMunicipios(todosMunicipios,municipality,range)}
 </section>
 <section class="zone-subpanel data-animate"><h4>Delitos con más casos</h4><p>El gráfico compara los ${conCasos} delitos con casos en esta selección y ordena primero los de mayor total.${reportados.size>conCasos?" La incautación de estupefacientes no aparece porque se mide en toneladas.":""} La longitud indica el volumen relativo y la cifra final da el número exacto de casos, útil para reconocer qué delitos concentran más reportes en la zona.</p>
   ${listaCorta(localCrimes.filter(item=>item.records>0))}
   ${parrafoLectura(lecturaRanking(localCrimes.filter(item=>item.records>0),{valor:item=>item.records,etiqueta:item=>item.name,total,plural:"delitos"}))}
 </section>
 <section class="zone-subpanel data-animate"><h4>Evolución anual</h4><p>La línea resume cómo se distribuyen los casos de ${htmlSeguro(where)} entre los años seleccionados. Cada punto representa la suma anual y ayuda a identificar cambios de volumen; no demuestra por sí mismo qué los causó. Los años parciales cubren menos meses y se comparan con cautela.</p>
   ${graficaLineas([{name:"Casos",values:yearlyFiltered.map(item=>item.value)}],yearlyFiltered.map(item=>item.label),`Evolución anual en ${where}`)}
   ${cambiosAnuales(yearlyFiltered)}
   ${parrafoLectura(lecturaAnual(yearlyFiltered.map(item=>({year:Number(item.label),value:item.value}))))}
 </section></div>
 ${topCrime?`<div class="zone-advice"><b>Una recomendación relacionada</b><p>${htmlSeguro(consejoPrevencion(topCrime.name))}</p></div>`:"<p class=\"data-empty\">No hay casos para esta combinación de filtros.</p>"}`;
 fichaMapa({total,nationalTotal,tasaZona,topCrime,yearlyFiltered,municipios:todosMunicipios.length,pais:where==="todas las regiones"});
 animarAnalisis(result);
 mostrarAlBajar(result);
}
// cambio de cada año frente al anterior; el año parcial no se compara porque tiene menos meses
function cambiosAnuales(anios){
 if(anios.length<2)return"";
 const items=anios.slice(1).map((item,i)=>{
  const year=Number(item.label),antes=anios[i];
  if(anioParcial(year))return`<li class="parcial"><span>${year}</span><b>Parcial</b><small>${coberturaAnual.get(year).monthsAvailable.length} meses, no se compara</small></li>`;
  const cambio=variacion(antes.value,item.value);
  return`<li class="${cambio===null?"":cambio>0?"sube":cambio<0?"baja":""}"><span>${year}</span><b>${textoVariacion(cambio)}</b><small>frente a ${antes.label}</small></li>`;
 }).join("");
 return`<div class="zone-cambios"><h5>Cambio frente al año anterior</h5><ul>${items}</ul></div>`;
}
// ficha del lugar junto al mapa: las cifras principales de la selección
function fichaMapa({total,nationalTotal,tasaZona,topCrime,yearlyFiltered,municipios,pais}){
 const ficha=document.getElementById("zoneMapaFicha");
 if(!ficha)return;
 const completos=yearlyFiltered.filter(item=>!anioParcial(Number(item.label))&&item.value);
 const pico=(completos.length?completos:yearlyFiltered).reduce((a,b)=>b.value>a.value?b:a,{value:0});
 const datos=[
  ["Casos",fmtData(total)],
  pais?["Municipios con casos",fmtData(municipios)]:["Parte del país",`${porcentaje(total,nationalTotal)} de los casos`],
  ["Por 100.000 habitantes",tasaZona===null?"Sin dato":`${fmtTasa(tasaZona)} al año`],
  ["Delito principal",topCrime?.name||"Sin casos"],
  ["Año con más casos",pico.value?`${pico.label}${completos.length?"":" (parcial)"} · ${fmtData(pico.value)}`:"Sin casos"]
 ];
 ficha.innerHTML=datos.map(([rotulo,valor])=>`<div><dt>${rotulo}</dt><dd>${htmlSeguro(valor)}</dd></div>`).join("");
}
// cuánto pesan los municipios principales frente al resto; con un solo municipio, su peso en el departamento
// grupos de la barra de concentración: al tocar un tramo se listan sus municipios
let concentraGrupos=[];
function concentracionMunicipios(municipios,municipio,range){
 concentraGrupos=[];
 if(!municipios.length)return"";
 const suma=lista=>lista.reduce((total,item)=>total+item.records,0);
 const total=suma(municipios);
 const barra=partes=>{
  concentraGrupos=partes;
  const visibles=partes.map((parte,i)=>({...parte,i})).filter(parte=>parte.valor);
  return`<div class="zone-concentra-barra">${visibles.map(parte=>
   `<button type="button" class="t${parte.i}" data-grupo="${parte.i}" tabindex="-1" aria-hidden="true" style="flex-grow:${parte.valor}" title="${htmlSeguro(`${parte.nombre}: ${fmtData(parte.valor)} casos · ${porcentaje(parte.valor,parte.de)}. Toca para ver cuáles son`)}"></button>`).join("")}</div>
  <ul class="zone-concentra-leyenda">${partes.map((parte,i)=>`<li><button type="button" data-grupo="${i}" aria-expanded="false" aria-controls="zoneConcentraDetalle"${parte.valor?"":" disabled"}><i class="t${i}"></i><span>${htmlSeguro(parte.nombre)}</span><b>${porcentaje(parte.valor,parte.de)}</b></button></li>`).join("")}</ul>
  <div class="zone-concentra-detalle" id="zoneConcentraDetalle" hidden></div>`;
 };
 if(municipio){
  // el municipio frente al resto de su departamento, en los mismos años
  const vecinos=[...zonaMunicipios.values()].filter(item=>item.department===municipio.department)
   .map(item=>({label:item.name,records:sumarAniosEnRango(item.annualRecords,range)}))
   .filter(item=>item.records>0).sort((a,b)=>b.records-a.records||a.label.localeCompare(b.label,"es"));
  const delDepartamento=suma(vecinos);
  const propio=municipios[0].records;
  const resto=vecinos.filter(item=>item.label!==municipio.name);
  const puesto=vecinos.findIndex(item=>item.label===municipio.name)+1;
  const partes=[{nombre:municipio.name,valor:propio,de:delDepartamento,lista:[{label:municipio.name,records:propio,puesto}]},
   {nombre:`Resto de ${municipio.department}`,valor:delDepartamento-propio,de:delDepartamento,lista:resto.map(item=>({...item,puesto:vecinos.indexOf(item)+1}))}];
  return`<div class="zone-concentra"><h5>¿Cuánto pesa en su departamento?</h5>${barra(partes)}
   <p>${htmlSeguro(municipio.name)} reúne el ${porcentaje(propio,delDepartamento)} de los casos de ${htmlSeguro(municipio.department)} en el mismo periodo${puesto?` y ocupa el puesto ${puesto} de ${fmtData(vecinos.length)} municipios con casos`:""}. Toca un color para ver los municipios.</p></div>`;
 }
 const conPuesto=municipios.map((item,k)=>({...item,puesto:k+1}));
 const primero=conPuesto.slice(0,1),siguientes=conPuesto.slice(1,10),resto=conPuesto.slice(10);
 const partes=[{nombre:`1.º ${primero[0].label}`,valor:suma(primero),de:total,lista:primero}];
 if(siguientes.length)partes.push({nombre:siguientes.length===1?"2.º":`Del 2.º al ${siguientes.length+1}.º`,valor:suma(siguientes),de:total,lista:siguientes});
 if(resto.length)partes.push({nombre:`Los otros ${fmtData(resto.length)} ${resto.length===1?"municipio":"municipios"}`,valor:suma(resto),de:total,lista:resto});
 const diez=municipios.slice(0,10);
 const texto=resto.length
  ?`Los ${diez.length} municipios de la lista reúnen el ${porcentaje(suma(diez),total)} de los casos; los otros ${fmtData(resto.length)} con casos suman el ${porcentaje(suma(resto),total)}. Toca un color para ver cuáles son.`
  :`${municipios.length===1?"Solo un municipio tiene":`Los ${municipios.length} municipios con casos están en la lista;`} el primero reúne el ${porcentaje(primero[0].records,total)}. Toca un color para ver cuáles son.`;
 return`<div class="zone-concentra"><h5>¿Qué tanto se concentran los casos?</h5>${barra(partes)}<p>${htmlSeguro(texto)}</p></div>`;
}
// abre o cierra la lista de municipios de un tramo; la lista se arma solo al abrirla
function abrirConcentra(caja,indice){
 const detalle=caja.querySelector(".zone-concentra-detalle"),grupo=concentraGrupos[indice];
 const botones=[...caja.querySelectorAll(".zone-concentra-leyenda button")];
 const abierto=!detalle.hidden&&detalle.dataset.grupo===String(indice);
 botones.forEach(boton=>boton.setAttribute("aria-expanded",String(!abierto&&boton.dataset.grupo===String(indice))));
 caja.querySelectorAll(".zone-concentra-barra button").forEach(boton=>boton.classList.toggle("apagado",!abierto&&boton.dataset.grupo!==String(indice)));
 if(abierto||!grupo){detalle.hidden=true;detalle.innerHTML="";delete detalle.dataset.grupo;return}
 const n=grupo.lista.length;
 detalle.dataset.grupo=String(indice);
 detalle.innerHTML=`<div class="zone-concentra-cab"><b><i class="t${indice}"></i>${htmlSeguro(grupo.nombre)}</b><small>${fmtData(n)} ${n===1?"municipio":"municipios"} · ${fmtData(grupo.valor)} casos · ${porcentaje(grupo.valor,grupo.de)}</small>
  <button type="button" class="zone-concentra-cerrar" aria-label="Cerrar la lista">×</button></div>
  <ol class="${n>12?"larga":""}">${grupo.lista.map(item=>`<li><span>${fmtData(item.puesto)}.</span><em>${htmlSeguro(item.label)}</em><b>${fmtData(item.records)}</b><small>${porcentaje(item.records,grupo.de)}</small></li>`).join("")}</ol>`;
 detalle.hidden=false;
}
document.getElementById("zoneResult")?.addEventListener("click",event=>{
 const caja=event.target.closest(".zone-concentra");
 if(!caja)return;
 if(event.target.closest(".zone-concentra-cerrar")){
  const abierto=caja.querySelector(".zone-concentra-detalle").dataset.grupo;
  abrirConcentra(caja,Number(abierto));caja.querySelector(`.zone-concentra-leyenda button[data-grupo="${abierto}"]`)?.focus();return;
 }
 const boton=event.target.closest("[data-grupo]");
 if(boton)abrirConcentra(caja,Number(boton.dataset.grupo));
});
document.getElementById("zoneResult")?.addEventListener("keydown",event=>{
 if(event.key!=="Escape")return;
 const caja=event.target.closest(".zone-concentra"),detalle=caja?.querySelector(".zone-concentra-detalle");
 if(detalle&&!detalle.hidden)caja.querySelector(".zone-concentra-cerrar").click();
});
function listaCorta(delitos){
 const grafico=graficaDatos(delitos,item=>item.records,item=>item.name,true);
 if(delitos.length<=10)return grafico;
 const texto=`Ver los ${delitos.length} delitos con casos`;
 return `<div class="lista-corta">${grafico}<button type="button" class="ver-lista" aria-expanded="false" data-texto="${texto}">${texto}</button></div>`;
}
document.addEventListener("click",event=>{
 const boton=event.target.closest(".ver-lista");
 if(!boton)return;
 const abierta=boton.parentElement.classList.toggle("abierta");
 boton.setAttribute("aria-expanded",String(abierta));
 boton.textContent=abierta?"Ver solo los 10 primeros":boton.dataset.texto;
 if(!abierta)boton.scrollIntoView({block:"center"});
 revelarAnalisisVisibles();
});
document.getElementById("zoneChange").addEventListener("click",()=>{
 document.querySelector(".zone-controls").scrollIntoView({behavior:"smooth",block:"center"});
 document.getElementById("zoneRegion").focus({preventScroll:true});
});
zoneRegion.addEventListener("change",()=>{
 zoneDepartment.value=TODAS_ZONAS;
 zoneMunicipality.value=TODAS_ZONAS;
 renderZoneOptions();
});
zoneDepartment.addEventListener("change",()=>{
 zoneMunicipality.value=TODAS_ZONAS;
 renderZoneOptions();
});
zoneMunicipality.addEventListener("change",renderZona);
conectarRangoAnual("zoneYearFrom","zoneYearTo",renderZona);
conectarRangoAnual("analysisYearFrom","analysisYearTo",actualizarAnalisisCompleto);
document.getElementById("resetZoneFilters").addEventListener("click",()=>{
 zoneYearFrom.value=String(CATALOGO.years[0]);
 zoneYearTo.value=String(CATALOGO.years.at(-1));
 zoneRegion.value=TODAS_ZONAS;
 zoneDepartment.value=TODAS_ZONAS;
 zoneMunicipality.value=TODAS_ZONAS;
 renderZoneOptions();
});
// mapa de «Tu zona»: resalta y acerca la región, el departamento o el municipio elegido.
// Los contornos municipales (MGN del DANE) se cargan por departamento, solo cuando se necesitan.
const mapaZona={svg:null,vista:null,animacion:0,turno:0,deptoDibujado:"",cargas:new Map()};
function vistaCompletaZona(){
 return String(window.INDECOL_MAPA?.viewBox||"0 0 680 760").split(/\s+/).map(Number);
}
const codigoDeptoMapa=clave=>window.INDECOL_MAPA?.departments.find(item=>item.key===clave)?.code||"";
function cargarMunicipios(codigo){
 if(!codigo)return Promise.resolve(null);
 if(window.INDECOL_MUNICIPIOS?.[codigo])return Promise.resolve(window.INDECOL_MUNICIPIOS[codigo]);
 if(!mapaZona.cargas.has(codigo)){
  mapaZona.cargas.set(codigo,new Promise(resolver=>{
   const script=document.createElement("script");
   script.src=`assets/data/municipios/${codigo}.js`;
   script.onload=()=>resolver(window.INDECOL_MUNICIPIOS?.[codigo]||null);
   // sin contornos el mapa sigue funcionando por departamento
   script.onerror=()=>{mapaZona.cargas.delete(codigo);resolver(null);};
   document.head.append(script);
  }));
 }
 return mapaZona.cargas.get(codigo);
}
// misma clave que arma «Tu zona» con los nombres del catálogo (sin «(CT)», «Guajira» como «La Guajira»)
const claveMunicipioMapa=item=>item.csvName?`${norm(nombreLugar(item.csvDepartment))}|${norm(nombreLugar(item.csvName))}`:"";
function construirMapaZona(){
 const contenedor=document.getElementById("zoneMap");
 const mapa=window.INDECOL_MAPA;
 if(!contenedor||!mapa?.departments?.length)return null;
 const formas=mapa.departments.map(item=>`<path class="zone-depto" data-zona-depto="${htmlSeguro(item.key)}" d="${item.path}" tabindex="0" role="button" aria-label="Elegir ${htmlSeguro(nombreLugar(item.name))}"><title>${htmlSeguro(nombreLugar(item.name))}</title></path>`).join("");
 contenedor.innerHTML=`<svg viewBox="${vistaCompletaZona().join(" ")}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Mapa de los departamentos y municipios de Colombia">${formas}</svg>`;
 mapaZona.elegir=clave=>{
  const info=zonaDepartamentos.get(clave);
  if(!info)return;
  zoneRegion.value=info.region;
  zoneMunicipality.value=TODAS_ZONAS;
  renderZoneOptions();
  zoneDepartment.value=clave;
  renderZoneOptions();
 };
 mapaZona.elegirMunicipio=clave=>{
  if(!zonaMunicipios.has(clave))return false;
  zoneMunicipality.value=clave;
  if(zoneMunicipality.value!==clave)return false;
  renderZona();
  return true;
 };
 const activar=objetivo=>{
  const municipio=objetivo.closest("[data-zona-muni]");
  if(municipio){if(municipio.dataset.zonaMuni)mapaZona.elegirMunicipio(municipio.dataset.zonaMuni);return true;}
  const forma=objetivo.closest("[data-zona-depto]");
  if(forma){mapaZona.elegir(forma.dataset.zonaDepto);return true;}
  return false;
 };
 contenedor.addEventListener("click",event=>activar(event.target));
 contenedor.addEventListener("keydown",event=>{
  if((event.key==="Enter"||event.key===" ")&&activar(event.target))event.preventDefault();
 });
 mapaZona.svg=contenedor.querySelector("svg");
 mapaZona.vista=vistaCompletaZona();
 return mapaZona.svg;
}
function dibujarMunicipios(claveDepto,lista){
 mapaZona.svg.querySelector(".zone-munis")?.remove();
 mapaZona.deptoDibujado="";
 if(!lista?.length)return;
 const ns="http://www.w3.org/2000/svg";
 const capa=document.createElementNS(ns,"g");
 capa.setAttribute("class","zone-munis");
 capa.innerHTML=lista.map(item=>{
  const clave=claveMunicipioMapa(item),datos=zonaMunicipios.get(clave);
  const nombre=datos?.name||nombreLugar(item.name);
  return datos
   ?`<path class="zone-muni" data-zona-muni="${htmlSeguro(clave)}" data-codigo="${item.code}" data-nombre="${htmlSeguro(nombreLugar(item.name))}" d="${item.path}" tabindex="0" role="button" aria-label="Elegir ${htmlSeguro(nombre)}"><title>${htmlSeguro(etiquetaLugar(nombreLugar(item.name),nombre))}</title></path>`
   :`<path class="zone-muni sin-datos" data-zona-muni="" data-codigo="${item.code}" d="${item.path}"><title>${htmlSeguro(nombre)} · sin casos reportados</title></path>`;
 }).join("");
 // el punto de la ubicación queda siempre encima
 mapaZona.svg.insertBefore(capa,mapaZona.svg.querySelector(".zone-yo"));
 mapaZona.deptoDibujado=claveDepto;
}
function encuadreZona(formas,minimoRelativo=.16){
 const completa=vistaCompletaZona();
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 formas.filter(Boolean).forEach(forma=>{
  const caja=forma.getBBox();
  x0=Math.min(x0,caja.x);y0=Math.min(y0,caja.y);
  x1=Math.max(x1,caja.x+caja.width);y1=Math.max(y1,caja.y+caja.height);
 });
 if(!Number.isFinite(x0))return completa;
 // margen alrededor y tamaño mínimo, para que un lugar pequeño no quede gigante
 const lado=Math.max(Math.max(x1-x0,y1-y0)*1.25,completa[2]*minimoRelativo);
 return[(x0+x1)/2-lado/2,(y0+y1)/2-lado/2,lado,lado];
}
const formaDepto=clave=>mapaZona.svg.querySelector(`[data-zona-depto="${CSS.escape(clave)}"]`);
// un municipio del SIEDCO puede ocupar varias áreas del DANE (Leticia suma las áreas no municipalizadas del Amazonas)
const formasMunicipio=clave=>clave?[...mapaZona.svg.querySelectorAll(`[data-zona-muni="${CSS.escape(clave)}"]`)]:[];
function moverVistaZona(destino){
 const svg=mapaZona.svg,inicio=mapaZona.vista||vistaCompletaZona();
 mapaZona.destino=destino;
 cancelAnimationFrame(mapaZona.animacion);
 const poner=vista=>{
  mapaZona.vista=vista;svg.setAttribute("viewBox",vista.map(valor=>valor.toFixed(3)).join(" "));
  mapaZona.alMover?.();
  // el punto de «Usar mi ubicación» conserva su tamaño en pantalla al acercar
  svg.querySelectorAll(".zone-yo").forEach(punto=>punto.setAttribute("r",(vista[2]*Number(punto.dataset.tamano)).toFixed(3)));
 };
 if(movimientoReducido.matches){poner(destino);return;}
 const comienzo=performance.now(),duracion=650;
 const paso=ahora=>{
  const t=Math.min(1,(ahora-comienzo)/duracion),suave=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  poner(inicio.map((valor,i)=>valor+(destino[i]-valor)*suave));
  if(t<1)mapaZona.animacion=requestAnimationFrame(paso);
 };
 mapaZona.animacion=requestAnimationFrame(paso);
}
// marca el municipio elegido y acerca el mapa a él; devuelve si tiene contorno
function enfocarMunicipio(clave){
 mapaZona.svg.querySelectorAll(".zone-muni").forEach(forma=>{
  const dentro=Boolean(clave)&&forma.dataset.zonaMuni===clave;
  forma.classList.toggle("is-elegido",dentro);
  if(forma.dataset.zonaMuni)forma.setAttribute("aria-pressed",String(dentro));
 });
 const formas=formasMunicipio(clave);
 if(formas.length)moverVistaZona(encuadreZona(formas,.035));
 const nota=document.getElementById("zoneMapaNota");
 if(formas.length>1){
  const nombre=zonaMunicipios.get(clave)?.name||"";
  const areas=formas.map(forma=>forma.dataset.nombre).filter(area=>sinTildes(area)!==sinTildes(nombre));
  nota.textContent=`SIEDCO registra en ${nombre} los casos de ${areas.join(", ")}, por eso se marcan todas esas áreas.`;
  nota.hidden=false;
 }
 return formas.length>0;
}
function actualizarMapaZona(){
 if(!mapaZona.svg&&!construirMapaZona())return;
 const turno=++mapaZona.turno;
 const region=zoneRegion.value||TODAS_ZONAS,departamento=zoneDepartment.value||TODAS_ZONAS;
 const claveMunicipio=zonaMunicipios.has(zoneMunicipality.value)?zoneMunicipality.value:"";
 const municipio=zonaMunicipios.get(claveMunicipio);
 let claves=[],lugar="Colombia";
 if(municipio){
  claves=[departmentKey(municipio.department)];
  lugar=`${municipio.name} · ${zonaDepartamentos.get(claves[0])?.name||municipio.department}`;
 }else if(departamento!==TODAS_ZONAS){
  claves=[departamento];
  lugar=zonaDepartamentos.get(departamento)?.name||lugar;
 }else if(region!==TODAS_ZONAS){
  claves=[...zonaDepartamentos.entries()].filter(([,item])=>item.region===region).map(([key])=>key);
  lugar=`Región ${zoneRegion.selectedOptions[0]?.textContent||""}`.trim();
 }
 const elegidos=new Set(claves);
 mapaZona.svg.classList.toggle("con-seleccion",elegidos.size>0);
 mapaZona.svg.querySelectorAll("[data-zona-depto]").forEach(forma=>{
  const dentro=elegidos.has(forma.dataset.zonaDepto);
  forma.classList.toggle("is-elegido",dentro);
  forma.setAttribute("aria-pressed",String(dentro));
 });
 document.getElementById("zoneMapaLugar").textContent=lugar;
 const nota=document.getElementById("zoneMapaNota");
 nota.hidden=true;
 // los municipios se dibujan cuando hay un solo departamento en pantalla
 const deptoMunicipios=municipio||departamento!==TODAS_ZONAS?claves[0]:"";
 if(!deptoMunicipios){
  dibujarMunicipios("",null);
  moverVistaZona(encuadreZona(claves.map(formaDepto)));
  return Promise.resolve();
 }
 if(mapaZona.deptoDibujado!==deptoMunicipios)dibujarMunicipios("",null);
 if(!(municipio&&mapaZona.deptoDibujado===deptoMunicipios&&enfocarMunicipio(claveMunicipio)))moverVistaZona(encuadreZona([formaDepto(deptoMunicipios)]));
 return cargarMunicipios(codigoDeptoMapa(deptoMunicipios)).then(lista=>{
  if(turno!==mapaZona.turno)return;
  if(mapaZona.deptoDibujado!==deptoMunicipios)dibujarMunicipios(deptoMunicipios,lista);
  if(municipio&&!enfocarMunicipio(claveMunicipio)){
   nota.textContent="Este municipio no aparece en el mapa municipal del DANE de 2024; se muestra su departamento.";
   nota.hidden=false;
   moverVistaZona(encuadreZona([formaDepto(deptoMunicipios)]));
  }else if(!municipio)enfocarMunicipio("");
 });
}
// «Usar mi ubicación»: la posición se usa solo en este navegador, no se envía a ningún servidor
function puntoEnMapa(longitud,latitud){
 const p=window.INDECOL_MAPA?.projection;
 if(!p)return null;
 return[p.offsetX+(longitud-p.minLon)*p.lonScale*p.scale,p.offsetY+(p.maxLat-latitud)*p.scale];
}
// busca la forma que contiene el punto; cerca de un límite o de la costa el GPS puede caer un poco por fuera
function formaEnPunto(formas,x,y,pasos){
 const dentro=(px,py)=>formas.find(forma=>forma.isPointInFill(new DOMPoint(px,py)));
 let forma=dentro(x,y);
 for(const radio of pasos){
  for(let angulo=0;angulo<360&&!forma;angulo+=30){
   forma=dentro(x+radio*Math.cos(angulo*Math.PI/180),y+radio*Math.sin(angulo*Math.PI/180));
  }
  if(forma)break;
 }
 return forma||null;
}
async function puntoEnIslas(x,y){
 const lista=await cargarMunicipios(codigoDeptoMapa("san andres"));
 const lienzo=document.createElement("canvas").getContext("2d");
 return Boolean(lista?.some(item=>[0,.3,.6].some(radio=>[0,90,180,270].some(angulo=>
  lienzo.isPointInPath(new Path2D(item.path),x+radio*Math.cos(angulo*Math.PI/180),y+radio*Math.sin(angulo*Math.PI/180))))));
}
function quitarMarcaUbicacion(){
 mapaZona.svg?.querySelectorAll(".zone-yo").forEach(punto=>punto.remove());
}
function marcarUbicacion(x,y){
 quitarMarcaUbicacion();
 const ns="http://www.w3.org/2000/svg",ancho=(mapaZona.vista||vistaCompletaZona())[2];
 [["zone-yo zone-yo-halo",.035],["zone-yo zone-yo-punto",.014]].forEach(([clase,tamano])=>{
  const punto=document.createElementNS(ns,"circle");
  punto.setAttribute("class",clase);punto.setAttribute("cx",x.toFixed(3));punto.setAttribute("cy",y.toFixed(3));
  punto.dataset.tamano=tamano;punto.setAttribute("r",(ancho*tamano).toFixed(3));
  const titulo=document.createElementNS(ns,"title");titulo.textContent="Tu ubicación";punto.append(titulo);
  mapaZona.svg.append(punto);
 });
}
function iniciarUbicacionZona(){
 const boton=document.getElementById("zoneUbicacion"),estado=document.getElementById("zoneUbicacionEstado");
 if(!boton)return;
 if(!("geolocation" in navigator)){boton.hidden=true;return;}
 const sinPunto=texto=>texto.replace(/\.$/,"");
 boton.addEventListener("click",()=>{
  if(!mapaZona.svg&&!construirMapaZona())return;
  boton.disabled=true;
  estado.textContent="Buscando tu ubicación… Si el navegador lo pregunta, acepta compartirla.";
  navigator.geolocation.getCurrentPosition(async posicion=>{
   const {longitude,latitude,accuracy}=posicion.coords;
   const punto=puntoEnMapa(longitude,latitude);
   const depto=punto&&formaEnPunto([...mapaZona.svg.querySelectorAll("[data-zona-depto]")],...punto,[1,2,3,4]);
   let clave=depto?.dataset.zonaDepto||"";
   // el contorno departamental no trae Providencia ni los cayos: se buscan en los municipios de San Andrés
   if(!clave&&punto&&await puntoEnIslas(...punto))clave="san andres";
   if(!clave||!zonaDepartamentos.has(clave)){
    boton.disabled=false;
    quitarMarcaUbicacion();
    estado.textContent="Tu ubicación parece estar fuera de Colombia. Elige el lugar en los filtros.";
    return;
   }
   mapaZona.elegir(clave);
   marcarUbicacion(...punto);
   const nombreDepto=sinPunto(zonaDepartamentos.get(clave).name);
   const precision=accuracy>1000?` La precisión es de unos ${fmtData(Math.round(accuracy/1000))} km: revisa que el municipio sea el tuyo.`:"";
   await cargarMunicipios(codigoDeptoMapa(clave));
   await actualizarMapaZona();
   boton.disabled=false;
   const forma=formaEnPunto([...mapaZona.svg.querySelectorAll(".zone-muni")],...punto,[.1,.25,.5,1]);
   if(forma?.dataset.zonaMuni&&mapaZona.elegirMunicipio(forma.dataset.zonaMuni)){
    const municipio=zonaMunicipios.get(forma.dataset.zonaMuni).name,area=forma.dataset.nombre;
    // solo se aclara cuando el área es otra, no cuando cambia la forma de escribir el nombre (Bogotá, D.C.)
    const otraArea=formasMunicipio(forma.dataset.zonaMuni).length>1&&sinTildes(area)!==sinTildes(municipio);
    const lugar=otraArea?`${area} (SIEDCO lo registra en ${municipio})`:municipio;
    estado.textContent=`Estás en ${sinPunto(etiquetaLugar(lugar,nombreDepto).replace(" · ",", "))}.${precision}`;
   }else{
    estado.textContent=`Estás en ${nombreDepto}. No encontramos datos de tu municipio: elígelo en la lista.`;
   }
  },error=>{
   boton.disabled=false;
   estado.textContent=error.code===error.PERMISSION_DENIED
    ?"No diste permiso para usar tu ubicación. Puedes activarlo en el navegador o elegir el lugar en los filtros."
    :"No se pudo obtener tu ubicación. Inténtalo de nuevo o elige el lugar en los filtros.";
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 });
 document.getElementById("resetZoneFilters").addEventListener("click",()=>{
  quitarMarcaUbicacion();
  estado.textContent="";
 });
}
iniciarUbicacionZona();
// + y −: acercan o alejan sobre el centro de lo que se ve; cerca del todo se puede arrastrar
function iniciarZoomZona(){
 const mas=document.getElementById("zoneZoomMas"),menos=document.getElementById("zoneZoomMenos");
 if(!mas)return;
 const completa=vistaCompletaZona();
 const minimo=completa[2]*.02;
 const acercado=vista=>vista[2]<completa[2]-.5||vista[3]<completa[3]-.5;
 const actualizarBotones=()=>{
  const vista=mapaZona.vista||completa;
  mas.disabled=vista[2]<=minimo*1.01;
  menos.disabled=!acercado(vista);
  mapaZona.svg?.classList.toggle("acercado",acercado(vista));
 };
 mapaZona.alMover=actualizarBotones;
 const zoom=factor=>{
  if(!mapaZona.svg&&!construirMapaZona())return;
  // se parte de la vista final, no de la animación en curso, para que varios clics seguidos sumen
  const [x,y,ancho,alto]=mapaZona.destino||mapaZona.vista||completa;
  const nuevoAncho=Math.max(minimo,ancho*factor),escala=nuevoAncho/ancho;
  // al alejar más allá del país completo se vuelve a la vista inicial
  if(nuevoAncho>=completa[2]||alto*escala>=completa[3]){moverVistaZona(completa);return;}
  const cx=x+ancho/2,cy=y+alto/2;
  moverVistaZona([cx-nuevoAncho/2,cy-alto*escala/2,nuevoAncho,alto*escala]);
 };
 mas.addEventListener("click",()=>zoom(1/1.6));
 menos.addEventListener("click",()=>zoom(1.6));
 // arrastrar el mapa acercado; un arrastre no cuenta como clic sobre un municipio
 const lienzo=document.getElementById("zoneMap");
 let arrastre=null,evitarClic=false;
 lienzo.addEventListener("pointerdown",event=>{
  const vista=mapaZona.vista;
  if(!mapaZona.svg||!vista||!acercado(vista)||event.button>0)return;
  arrastre={id:event.pointerId,x:event.clientX,y:event.clientY,vista:[...vista],movido:false};
 });
 lienzo.addEventListener("pointermove",event=>{
  if(!arrastre||event.pointerId!==arrastre.id)return;
  const dx=event.clientX-arrastre.x,dy=event.clientY-arrastre.y;
  if(!arrastre.movido&&Math.hypot(dx,dy)<5)return;
  if(!arrastre.movido){arrastre.movido=true;lienzo.setPointerCapture(event.pointerId);mapaZona.svg.classList.add("arrastrando");cancelAnimationFrame(mapaZona.animacion);}
  const caja=mapaZona.svg.getBoundingClientRect(),v=arrastre.vista;
  const escala=Math.max(v[2]/caja.width,v[3]/caja.height);
  const vista=[v[0]-dx*escala,v[1]-dy*escala,v[2],v[3]];
  mapaZona.vista=mapaZona.destino=vista;
  mapaZona.svg.setAttribute("viewBox",vista.map(valor=>valor.toFixed(3)).join(" "));
 });
 const soltar=event=>{
  if(!arrastre||event.pointerId!==arrastre.id)return;
  if(arrastre.movido){evitarClic=true;setTimeout(()=>evitarClic=false,0);}
  mapaZona.svg?.classList.remove("arrastrando");
  arrastre=null;
 };
 lienzo.addEventListener("pointerup",soltar);
 lienzo.addEventListener("pointercancel",soltar);
 lienzo.addEventListener("click",event=>{if(evitarClic){event.stopImmediatePropagation();event.preventDefault();}},true);
 actualizarBotones();
}
iniciarZoomZona();
// casilla de municipio: se elige de la lista o se escribe y aparecen sugerencias desde la primera letra.
// El <select id="zoneMunicipality"> oculto sigue guardando la elección (y respeta región y departamento).
function sincronizarComboMunicipio(){
 const campo=document.getElementById("zoneMunicipioTexto");
 if(!campo||document.activeElement===campo)return;
 campo.value=zoneMunicipality.value===TODAS_ZONAS?"":zoneMunicipality.selectedOptions[0]?.textContent||"";
}
function iniciarComboMunicipio(){
 const campo=document.getElementById("zoneMunicipioTexto"),lista=document.getElementById("zoneMunicipioLista");
 const abrir=document.getElementById("zoneMunicipioAbrir");
 if(!campo)return;
 let visibles=[],activa=-1;
 const textoElegido=()=>zoneMunicipality.value===TODAS_ZONAS?"":zoneMunicipality.selectedOptions[0]?.textContent||"";
 const cerrar=()=>{lista.hidden=true;campo.setAttribute("aria-expanded","false");campo.removeAttribute("aria-activedescendant");activa=-1;};
 const resaltar=(texto,consulta)=>{
  const inicio=consulta?norm(texto).indexOf(consulta):-1;
  if(inicio<0)return htmlSeguro(texto);
  return`${htmlSeguro(texto.slice(0,inicio))}<mark>${htmlSeguro(texto.slice(inicio,inicio+consulta.length))}</mark>${htmlSeguro(texto.slice(inicio+consulta.length))}`;
 };
 const marcar=indice=>{
  activa=indice;
  lista.querySelectorAll("[data-i]").forEach((item,i)=>item.setAttribute("aria-selected",String(i===indice)));
  const actual=lista.querySelector(`[aria-selected="true"]`);
  if(actual){campo.setAttribute("aria-activedescendant",actual.id);actual.scrollIntoView({block:"nearest"});}
 };
 // todo=true muestra la lista completa (al abrir); si no, filtra por lo escrito
 const mostrar=(todo=false)=>{
  const consulta=todo?"":norm(campo.value.trim()).replace(/[.,·]/g," ").replace(/\s+/g," ").trim();
  const opciones=[...zoneMunicipality.options].map(opcion=>{
   const [nombre,depto=""]=opcion.textContent.split(" · ");
   return{valor:opcion.value,nombre,depto,buscar:norm(nombre),buscarTodo:norm(opcion.textContent).replace(/[.,·]/g," ")};
  });
  if(!consulta){
   visibles=opciones;
  }else{
   const palabras=consulta.split(" ");
   visibles=opciones.filter(item=>item.valor!==TODAS_ZONAS&&palabras.every(palabra=>item.buscarTodo.includes(palabra)))
    .map(item=>({...item,orden:item.buscar.startsWith(consulta)?0:item.buscar.split(/\s+/).some(parte=>parte.startsWith(palabras[0]))?1:2}))
    .sort((a,b)=>a.orden-b.orden||compararTexto(a.nombre,b.nombre));
  }
  const palabra=consulta.split(" ")[0];
  lista.innerHTML=visibles.length?visibles.map((item,i)=>`<span class="zone-opcion" id="zoneMuniOp${i}" role="option" aria-selected="false" data-i="${i}"><b>${item.valor===TODAS_ZONAS?"Todos los municipios":resaltar(item.nombre,palabra)}</b>${item.depto?`<small>${htmlSeguro(item.depto)}</small>`:""}</span>`).join("")
   :`<span class="zone-opcion vacia" role="option" aria-disabled="true">No encontramos ese municipio${zoneDepartment.value!==TODAS_ZONAS||zoneRegion.value!==TODAS_ZONAS?" en la región o el departamento elegidos":""}. Revisa cómo se escribe.</span>`;
  lista.hidden=false;campo.setAttribute("aria-expanded","true");
  const elegido=visibles.findIndex(item=>item.valor===zoneMunicipality.value);
  marcar(consulta?(visibles.length?0:-1):Math.max(0,elegido));
 };
 const elegir=item=>{
  if(!item)return;
  cerrar();
  campo.value=item.valor===TODAS_ZONAS?"":`${item.nombre}${item.depto?` · ${item.depto}`:""}`;
  const municipio=zonaMunicipios.get(item.valor);
  // al elegir un municipio también quedan su región y su departamento, para ubicar a la persona
  if(municipio&&(mapaZona.svg||construirMapaZona())){
   mapaZona.elegir(departmentKey(municipio.department));
   mapaZona.elegirMunicipio(item.valor);
   return;
  }
  zoneMunicipality.value=item.valor;
  zoneMunicipality.dispatchEvent(new Event("change"));
 };
 campo.addEventListener("input",()=>mostrar(!campo.value.trim()));
 campo.addEventListener("focus",()=>{campo.select();mostrar(true);});
 // también al hacer clic, por si la casilla ya tenía el foco y la lista estaba cerrada
 campo.addEventListener("click",()=>{if(lista.hidden)mostrar(true);});
 campo.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();
   if(lista.hidden){mostrar(true);return;}
   if(visibles.length)marcar((activa+(event.key==="ArrowDown"?1:-1)+visibles.length)%visibles.length);
  }else if(event.key==="Enter"){
   if(!lista.hidden&&visibles[activa]){event.preventDefault();elegir(visibles[activa]);}
  }else if(event.key==="Escape"){cerrar();campo.value=textoElegido();}
 });
 // mousedown: se elige antes de que la casilla pierda el foco
 lista.addEventListener("mousedown",event=>{
  const opcion=event.target.closest("[data-i]");
  event.preventDefault();
  if(opcion)elegir(visibles[Number(opcion.dataset.i)]);
 });
 abrir.addEventListener("mousedown",event=>{
  event.preventDefault();
  if(lista.hidden){campo.focus();mostrar(true);}else cerrar();
 });
 // si se sale sin elegir, la casilla vuelve a mostrar lo que está elegido
 campo.addEventListener("blur",()=>setTimeout(()=>{cerrar();campo.value=textoElegido();},120));
 sincronizarComboMunicipio();
}
iniciarComboMunicipio();
// descargas: archivos ya preparados por scripts/generar_descargas.py
function iniciarDescargas(){
 const selector=document.getElementById("zoneAnnualCsvYear"),enlace=document.getElementById("exportAnnualZoneCsv");
 const archivos=window.INDECOL_DESCARGAS;
 const megas=bytes=>`${fmtData(Math.round(bytes/1e6))} MB`;
 selector.innerHTML=`<option value="completo">CSV completo (${CATALOGO.years[0]}–${CATALOGO.years.at(-1)})</option>${CATALOGO.years
  .filter(year=>archivos[year]).map(year=>`<option value="${year}">${etiquetaAnual(year)}</option>`).join("")}`;
 const mostrar=()=>{
  const archivo=archivos[selector.value];
  enlace.href=archivo.file;
  document.getElementById("zoneAnnualCsvStatus").textContent=
   `Archivo comprimido (.zip) de ${megas(archivo.zipBytes)}. Al abrirlo: ${fmtData(archivo.rows)} filas, ${fmtData(archivo.cases)} casos, ${megas(archivo.bytes)}.`;
 };
 selector.addEventListener("change",mostrar);
 mostrar();
}
iniciarDescargas();
renderAnalisisGeneral();
inicializarAniosZona();
renderZoneOptions();
renderComparaMunicipios();
function registrosDepartamento(selectedKey){
 const crimes=[];
 let total=0;
 const range=rangoAnalisisActual();
 DELITOS_DATA.forEach(crime=>{
  const records=casosDeptoEnRango(crime,selectedKey,range);
  if(records){
   total+=records;
   crimes.push({name:crime.name,records});
  }
 });
 crimes.sort((a,b)=>b.records-a.records||a.name.localeCompare(b.name,"es"));
 return{total,crimes};
}
function registrosNacionales(){
 const crimes=DELITOS_DATA.map(crime=>({name:crime.name,records:registrosEnRango(crime.years)}))
  .filter(item=>item.records).sort((a,b)=>b.records-a.records||a.name.localeCompare(b.name,"es"));
 return{total:crimes.reduce((sum,item)=>sum+item.records,0),crimes};
}
const mapaDepartamentos=window.INDECOL_MAPA;
mapaDepartamentos?.departments?.forEach(item=>item.name=nombreLugar(item.name));
if(!mapaDepartamentos?.departments?.length){
 throw new Error("No se pudo cargar assets/data/departamentos.js. Regenera el mapa departamental.");
}
const departmentMap=document.getElementById("departmentMap");
const departmentSelection=document.getElementById("departmentSelection");
const departmentCrimes=document.getElementById("departmentCrimes");
// recuadro del mapa: el total cubre todo el período elegido; promedios y año mayor, solo años cerrados
function resumenPeriodo(nombre,casosDelAnio,{startYear,endYear}){
 const years=CATALOGO.years.filter(year=>year>=startYear&&year<=endYear);
 const cerrados=years.filter(year=>periodosCompletos.has(year));
 const abiertos=years.filter(year=>!periodosCompletos.has(year));
 const sumar=lista=>lista.reduce((sum,year)=>sum+casosDelAnio(year),0);
 const total=sumar(years);
 const mesFinal=year=>MESES_COMPLETOS[coberturaAnual.get(year).monthsAvailable.at(-1)-1];
 const titulo=years.length>1?`Años ${years[0]}–${years.at(-1)}`
  :cerrados.length?`Año cerrado ${years[0]}`:`Año en curso ${years[0]}`;
 let datos=[];
 if(cerrados.length>1){
  const mayor=cerrados.reduce((a,b)=>casosDelAnio(b)>casosDelAnio(a)?b:a);
  datos=[["Promedio por año",fmtData(Math.round(sumar(cerrados)/cerrados.length))],["Año con más casos",total?mayor:"—"]];
 }else if(years.length>1){
  datos=years.map(year=>[`Casos en ${year}`,fmtData(casosDelAnio(year))]);
 }else if(cerrados.length){
  const dias=new Date(cerrados[0],1,29).getMonth()===1?366:365;
  datos=[["Promedio por mes",fmtData(Math.round(total/12))],["Promedio por día",fmtData(Math.round(total/dias))]];
 }
 const nota=abiertos.length?`${abiertos.join(", ")} va solo hasta ${mesFinal(abiertos.at(-1))}, mes incompleto${cerrados.length>1?", y no entra en el promedio":""}.`:"";
 return`<strong>${htmlSeguro(nombre)}</strong><small class="ms-periodo">${titulo}</small>
  <div class="ms-total"><b>${fmtData(total)}</b><small>casos reportados</small></div>
  ${datos.length?`<dl class="ms-datos">${datos.map(([rotulo,valor])=>`<div><dt>${rotulo}</dt><dd>${valor}</dd></div>`).join("")}</dl>`:""}
  <small class="ms-nota">${nota} Incluye capturas y otros resultados de la Policía.</small>`;
}
function renderDepartmentDetails(key){
 const picker=document.getElementById("departmentPicker");
 if(picker)picker.value=key||"";
 const departamento=mapaDepartamentos.departments.find(item=>item.key===key)?.name;
 const name=departamento||"Colombia";
 const {total,crimes}=departamento?registrosDepartamento(key):registrosNacionales();
 const {startYear,endYear}=rangoAnalisisActual();
 const casosDelAnio=year=>departamento
  ?casosDepartamentales().get(key)?.get(year)||0
  :DELITOS_DATA.reduce((sum,crime)=>sum+registrosEnRango(crime.years,{startYear:year,endYear:year}),0);
 departmentSelection.innerHTML=resumenPeriodo(name,casosDelAnio,{startYear,endYear});
 if(!total){
  departmentCrimes.innerHTML=`<p class="data-empty">No se encontraron casos SIEDCO asociados a ${htmlSeguro(name)}.</p>`;
  return;
 }
 departmentCrimes.innerHTML=`<h4>Top 10 delitos en ${htmlSeguro(name)}</h4><p>Conteos para ${startYear}–${endYear}. ${departamento?"Al seleccionar el departamento, los demás gráficos también se filtran por este territorio.":"Toca o señala un departamento del mapa para ver su detalle."}</p>
 <div class="map-top-header" aria-hidden="true"><span></span><span>Delito</span><span>Casos</span><span>%</span></div>
 <ol class="map-top-list">${crimes.slice(0,10).map((crime,index)=>`<li>
  <span class="map-rank">${String(index+1).padStart(2,"0")}</span>
  <span class="map-crime-name" title="${htmlSeguro(crime.name)}: ${fmtData(crime.records)} casos, ${porcentaje(crime.records,total)}"><span>${htmlSeguro(crime.name)}</span><i><b data-bar-target style="--bar:${(crime.records/total*100).toFixed(2)}%;--i:${index}"></b></i></span>
  <strong>${fmtData(crime.records)}</strong><small>${porcentaje(crime.records,total)}</small>
 </li>`).join("")}</ol>
 ${departamento?parrafoLectura(`En ${name}, ${crimes[0].name} es el delito con más casos (${porcentaje(crimes[0].records,total)} ${departamento?"del departamento":"del país"}) y los diez primeros de la lista reúnen ${porcentaje(crimes.slice(0,10).reduce((sum,item)=>sum+item.records,0),total)} de sus ${fmtData(total)} casos.`):""}`;
 seguirAlBajar(departmentCrimes);
 const barras=departmentCrimes.querySelectorAll("[data-bar-target]");
 if(movimientoReducido.matches)barras.forEach(barra=>barra.classList.add("data-bar-revealed"));
 else enSiguienteCuadro(()=>barras.forEach(barra=>barra.classList.add("data-bar-revealed")));
}
let detalleDepartamentoActual="";
function setHoveredDepartment(key,forzar=false){
 const visibleKey=departmentPinnedKey||key||"";
 const firma=`${visibleKey}|${departmentPinnedKey}`;
 if(!forzar&&firma===detalleDepartamentoActual)return;
 detalleDepartamentoActual=firma;
 departmentMap.classList.toggle("has-pinned-selection",Boolean(departmentPinnedKey));
 departmentMap.querySelectorAll("[data-department]").forEach(path=>{
  path.classList.toggle("is-active",path.dataset.department===visibleKey);
  path.classList.toggle("is-pinned",path.dataset.department===departmentPinnedKey);
  path.setAttribute("aria-pressed",String(path.dataset.department===departmentPinnedKey));
 });
 renderDepartmentDetails(visibleKey);
}
let departmentTotals=new Map(mapaDepartamentos.departments.map(item=>[
 item.key,registrosDepartamento(item.key).total
]));
let totalTerritorialRecords=[...departmentTotals.values()].reduce((sum,value)=>sum+value,0);
let largestDepartment=Math.max(1,...departmentTotals.values());
const mapaPorTasa=()=>document.getElementById("mapMode").value==="tasa"&&aniosParaTasa(rangoAnalisisActual()).length>0;
// colores de la página: crema = menos casos, azul oscuro = más casos
const ESCALA_MAPA=[[232,218,192],[24,50,74]];
function departmentColor(total,mayor=largestDepartment){
 const posicion=Math.sqrt(total/mayor)*(ESCALA_MAPA.length-1);
 const tramo=Math.min(Math.floor(posicion),ESCALA_MAPA.length-2),parte=posicion-tramo;
 return `rgb(${ESCALA_MAPA[tramo].map((canal,i)=>Math.round(canal+(ESCALA_MAPA[tramo+1][i]-canal)*parte)).join(", ")})`;
}
const departmentOptions=[...mapaDepartamentos.departments]
 .sort((a,b)=>a.name.localeCompare(b.name,"es"));
const departmentOptionMarkup=departmentOptions.map(item=>
 `<option value="${htmlSeguro(item.key)}">${htmlSeguro(item.name)}</option>`
).join("");
document.getElementById("departmentPicker").innerHTML=
 '<option value="">Todos los departamentos</option>'+departmentOptionMarkup;
["departmentCompareA","departmentCompareB"].forEach((id,index)=>{
 const select=document.getElementById(id);
 select.innerHTML=departmentOptionMarkup;
 const largest=[...departmentTotals.entries()].sort((a,b)=>b[1]-a[1]);
 select.value=largest[index]?.[0]||departmentOptions[index]?.key||"";
 select.addEventListener("change",renderDepartmentComparison);
});
document.getElementById("departmentPicker").addEventListener("change",event=>{
 departmentPinnedKey=event.target.value;
 actualizarAnalisisCompleto();
});
const svgPaths=mapaDepartamentos.departments.map(item=>{
 const total=departmentTotals.get(item.key)||0;
 const fill=departmentColor(total);
 return `<path class="department-shape" data-department="${htmlSeguro(item.key)}" d="${item.path}" fill="${fill}" tabindex="0" role="button" aria-pressed="false" aria-label="${htmlSeguro(item.name)}: ${fmtData(total)} casos reportados"><title>${htmlSeguro(item.name)} · ${fmtData(total)} casos</title></path>`;
}).join("");
departmentMap.innerHTML=`<svg viewBox="${htmlSeguro(mapaDepartamentos.viewBox)}" role="group" aria-label="Mapa interactivo de los departamentos de Colombia">${svgPaths}</svg>`;
function renderDepartmentMap(){
 const {startYear,endYear}=rangoAnalisisActual();
 departmentTotals=new Map(mapaDepartamentos.departments.map(item=>[
  item.key,registrosDepartamento(item.key).total
 ]));
 totalTerritorialRecords=[...departmentTotals.values()].reduce((sum,value)=>sum+value,0);
 largestDepartment=Math.max(1,...departmentTotals.values());
 const range={startYear,endYear},porTasa=mapaPorTasa();
 const tasas=new Map(rankingTasas(casosDepartamentales(),range).map(item=>[item.key,item.tasa]));
 const mayorTasa=Math.max(1,...tasas.values());
 departmentMap.querySelectorAll("[data-department]").forEach(path=>{
  const key=path.dataset.department;
  const total=departmentTotals.get(key)||0;
  const name=mapaDepartamentos.departments.find(item=>item.key===key)?.name||key;
  const tasa=tasas.has(key)?`, ${fmtTasa(tasas.get(key))} al año por cada 100.000 habitantes`:"";
  path.setAttribute("fill",porTasa?departmentColor(tasas.get(key)||0,mayorTasa):departmentColor(total));
  path.setAttribute("aria-label",`${name}: ${fmtData(total)} casos entre ${startYear} y ${endYear}${tasa}`);
  path.querySelector("title").textContent=`${name} · ${fmtData(total)} casos${tasa}`;
 });
 document.getElementById("mapLegendLow").textContent=porTasa?"Tasa baja":"Menos casos";
 document.getElementById("mapLegendHigh").textContent=porTasa?"Tasa alta":"Más casos";
 document.getElementById("analysisMapDescription").textContent=
  `${porTasa
   ?`El color de cada departamento representa sus casos al año por cada 100.000 habitantes (${textoAniosTasa(range)}), así que permite comparar territorios de distinto tamaño.`
   :`El color de cada departamento representa la suma de casos de ${startYear}–${endYear} respecto a los demás territorios visibles. Son totales; en «Colorear el mapa por» puedes cambiar a la tasa según la población.`}${document.getElementById("mapMode").value==="tasa"&&!porTasa?` ${SIN_ANIO_COMPLETO}`:""} Pasa el cursor o enfoca un departamento para consultar su resumen; selecciónalo para filtrar las tarjetas y los gráficos.`;
 setHoveredDepartment(departmentPinnedKey,true);
}
function renderDepartmentComparison(){
 const firstSelect=document.getElementById("departmentCompareA");
 const secondSelect=document.getElementById("departmentCompareB");
 if(departmentPinnedKey){
  firstSelect.value=departmentPinnedKey;
  if(secondSelect.value===departmentPinnedKey){
   secondSelect.value=departmentOptions.find(item=>item.key!==departmentPinnedKey)?.key||"";
  }
 }
 const first=firstSelect.value;
 const second=secondSelect.value;
 const result=document.getElementById("departmentCompareResult");
 const firstName=departmentOptions.find(item=>item.key===first)?.name;
 const secondName=departmentOptions.find(item=>item.key===second)?.name;
 if(!firstName||!secondName||first===second){
  result.innerHTML='<p class="data-empty">Selecciona dos departamentos distintos para compararlos.</p>';
  return;
 }
 const firstData=registrosDepartamento(first),secondData=registrosDepartamento(second);
 const firstCrimes=new Map(firstData.crimes.map(item=>[item.name,item.records]));
 const secondCrimes=new Map(secondData.crimes.map(item=>[item.name,item.records]));
 const rows=[...new Set([...firstCrimes.keys(),...secondCrimes.keys()])]
  .map(name=>({name,first:firstCrimes.get(name)||0,second:secondCrimes.get(name)||0}))
  .sort((a,b)=>Math.max(b.first,b.second)-Math.max(a.first,a.second)||a.name.localeCompare(b.name,"es"))
  .slice(0,10);
 const {startYear,endYear}=rangoAnalisisActual();
 const mayor=firstData.total>=secondData.total?{name:firstName,data:firstData}:{name:secondName,data:secondData};
 const menor=mayor.name===firstName?{name:secondName,data:secondData}:{name:firstName,data:firstData};
 const brecha=[...rows].sort((a,b)=>Math.abs(b.first-b.second)-Math.abs(a.first-a.second))[0];
 const compartidos=rows.filter(item=>item.first&&item.second).length;
 const lecturaComparacion=`${mayor.name} registra ${fmtData(mayor.data.total)} casos entre ${startYear} y ${endYear}${menor.data.total?`, ${fmtCambio((mayor.data.total/menor.data.total-1)*100)}% más que ${menor.name} (${fmtData(menor.data.total)})`:`, mientras ${menor.name} no tiene casos en el periodo`}. ${firstData.crimes[0]?.name&&firstData.crimes[0].name===secondData.crimes[0]?.name?`En ambos el delito principal es ${firstData.crimes[0].name}.`:`El delito principal es ${firstData.crimes[0]?.name||"—"} en ${firstName} y ${secondData.crimes[0]?.name||"—"} en ${secondName}.`}${brecha?` La mayor diferencia aparece en ${brecha.name}: ${fmtData(Math.abs(brecha.first-brecha.second))} casos de distancia.`:""} ${compartidos} de los ${rows.length} delitos de la tabla tienen casos en ambos departamentos.`;
 const range={startYear,endYear};
 const comparados=rankingTasas(casosDepartamentales(),range).filter(item=>item.key===first||item.key===second);
 result.innerHTML=`<p>Compara los casos SIEDCO de ${startYear}–${endYear} y la tasa según la población de cada departamento. Se muestran los delitos con mayor volumen en cualquiera de los dos.</p>
 <div class="department-compare-chart">${graficaDatos(
  [{label:firstName,value:firstData.total},{label:secondName,value:secondData.total}],
  item=>item.value,item=>item.label,true)}</div>
 ${comparados.length===2?`<h5>Casos al año por cada 100.000 habitantes (${textoAniosTasa(range)})</h5><div class="department-compare-chart">${graficaDatos(comparados,item=>redondearTasa(item.tasa),item=>item.label,true)}</div>`:""}
 ${parrafoLectura(`${lecturaComparacion}${comparados.length===2?` Teniendo en cuenta la población, la tasa más alta es la de ${comparados[0].label}: ${fmtTasa(comparados[0].tasa)} frente a ${fmtTasa(comparados[1].tasa)} de ${comparados[1].label}.`:""}`)}
 <div class="department-compare-table-wrap"><table><caption>Diez delitos con mayor conteo combinado · ${startYear}–${endYear}</caption>
 <thead><tr><th scope="col">Delito</th><th scope="col">${htmlSeguro(firstName)}</th><th scope="col">${htmlSeguro(secondName)}</th></tr></thead>
 <tbody>${rows.map(item=>`<tr><th scope="row">${htmlSeguro(item.name)}</th><td>${fmtData(item.first)}</td><td>${fmtData(item.second)}</td></tr>`).join("")}</tbody>
 </table></div>`;
 animarAnalisis(result.closest(".data-animate"));
 mostrarAlBajar(result);
}
renderDepartmentComparison();
renderDepartmentMap();
renderAnalisisNarrativa();
renderAnalisisMejoras();
renderHomeInsight();
document.getElementById("mapMode").addEventListener("change",()=>{
 renderDepartmentMap();
 renderAnalisisNarrativa();
});
departmentMap.addEventListener("pointerover",event=>{
 const path=event.target.closest("[data-department]");
 if(path&&!departmentPinnedKey)setHoveredDepartment(path.dataset.department);
});
departmentMap.addEventListener("focusin",event=>{
 const path=event.target.closest("[data-department]");
 if(path&&!departmentPinnedKey)setHoveredDepartment(path.dataset.department);
});
departmentMap.addEventListener("click",event=>{
 const path=event.target.closest("[data-department]");
 if(!path)return;
 departmentPinnedKey=departmentPinnedKey===path.dataset.department?"":path.dataset.department;
 actualizarAnalisisCompleto();
});
departmentMap.addEventListener("keydown",event=>{
 const path=event.target.closest("[data-department]");
 if(!path||!["Enter"," "].includes(event.key))return;
 event.preventDefault();
 departmentPinnedKey=departmentPinnedKey===path.dataset.department?"":path.dataset.department;
 actualizarAnalisisCompleto();
});
[["stat-records",CATALOGO.totalCases],["stat-crimes",CATALOGO.crimeCount],["stat-categories",CATALOGO.categoryCount]].forEach(([id,value])=>{
 const elemento=document.getElementById(id);
 if(!elemento)return;
 elemento.dataset.countValue=value;
 elemento.textContent=fmtData(value);
});
const periodoDatos=document.getElementById("stat-period");
if(periodoDatos)periodoDatos.textContent=CATALOGO.years.length
 ?`${CATALOGO.years[0]}–${CATALOGO.years.at(-1)}`:"Sin fechas válidas";
const registrosPortada=document.getElementById("heroRecordCount");
if(registrosPortada)registrosPortada.textContent=fmtData(CATALOGO.totalCases);
const rpubsCases=document.getElementById("rpubsCases");
if(rpubsCases)rpubsCases.textContent=fmtData(CATALOGO.totalCases);
(function hallazgosInforme(){
 const destino=document.getElementById("rpubsHallazgos");
 const completos=[...totalAnual].filter(([year])=>periodosCompletos.has(year)).sort((a,b)=>a[0]-b[0]);
 if(!destino||completos.length<2)return;
 const [primero,ultimo]=[completos[0],completos.at(-1)],cambio=(ultimo[1]/primero[1]-1)*100;
 const [clave,casosDepto]=[...departmentTotals].sort((a,b)=>b[1]-a[1])[0];
 const depto=mapaDepartamentos.departments.find(item=>item.key===clave)?.name;
 const categoria=[...CATEGORIAS].sort((a,b)=>casos(b)-casos(a))[0];
 destino.innerHTML=[
  [textoVariacion(cambio),"Evolución",`Los casos pasaron de ${fmtData(primero[1])} en ${primero[0]} a ${fmtData(ultimo[1])} en ${ultimo[0]}, los años completos de los extremos.`],
  [porcentaje(casosDepto,totalTerritorialRecords),"Territorio",`${depto} concentra la mayor parte de los casos con departamento identificado: ${fmtData(casosDepto)}.`],
  [porcentaje(casos(categoria),CATALOGO.totalCases),"Categoría",`${categoria.name} es la categoría con más casos: ${fmtData(casos(categoria))}.`]
 ].map(([cifra,tema,texto])=>`<article><span>${tema}</span><strong>${cifra}</strong><p>${htmlSeguro(texto)}</p></article>`).join("");
})();
const periodoPortada=document.getElementById("heroPeriod");
if(periodoPortada)periodoPortada.textContent=CATALOGO.years.length
 ?`${CATALOGO.years[0]}–${CATALOGO.years.at(-1)}`:"Periodo no disponible";
const departamentosPortada=document.getElementById("heroDepartmentCount");
if(departamentosPortada)departamentosPortada.textContent=`${mapaDepartamentos.departments.length} departamentos`;
const mapaPortada=document.getElementById("heroMap");
if(mapaPortada)mapaPortada.innerHTML=`<svg viewBox="${htmlSeguro(mapaDepartamentos.viewBox)}" focusable="false">${mapaDepartamentos.departments.map(item=>`<path d="${htmlSeguro(item.path)}"></path>`).join("")}</svg>`;
DELITOS.splice(0,DELITOS.length,...DELITOS_DATA.map(crime=>({nombre:crime.name})));
document.getElementById("dvCnt").textContent=`${CATALOGO.categoryCount} categorías · ${CATALOGO.crimeCount} delitos`;
dvNav.innerHTML=CATEGORIAS.map(category=>`<div class="dg" data-cat="${htmlSeguro(category.id)}">
 <button type="button" class="dgh" aria-expanded="false"><span>${htmlSeguro(category.name)}</span><em>${category.crimes.length}</em><i></i></button>
 <div class="dgl"><div>
  <div class="di category-link" data-q="${htmlSeguro(norm(category.name))}"><a class="dil" href="#delitos/${encodeURIComponent(category.id)}"><span>${iconoCategoria(category.id)}</span>Ver análisis de categoría</a></div>
  ${category.crimes.map(crime=>`<div class="di" data-crime="${htmlSeguro(crime.id)}" data-q="${htmlSeguro(norm(`${category.name} ${crime.name}`))}"><a class="dil" href="#delitos/${encodeURIComponent(category.id)}/${encodeURIComponent(crime.id)}"><span>${iconoCategoria(category.id)}</span>${htmlSeguro(crime.name)}</a></div>`).join("")}
 </div></div>
</div>`).join("")+'<p class="dv-vacio" id="dvNo" hidden>No hay categorías o delitos con ese nombre.</p>';
const mapaCobertura=`<svg class="info-coverage-map" viewBox="${htmlSeguro(mapaDepartamentos.viewBox)}" role="img" aria-label="Mapa de Colombia dividido por departamentos">${mapaDepartamentos.departments.map(item=>`<path d="${htmlSeguro(item.path)}"></path>`).join("")}</svg>`;
const INFO=[
 {title:"Qué es Indecol",visual:'<img class="info-brand-logo" src="assets/images/logo-principal.png" alt="Logotipo de Indecol">',text:"Indecol significa Indicadores Delictivos en Colombia. Es una página para explorar los casos reportados por delito, año y territorio, pensada para estudiantes, periodistas, autoridades locales y cualquier ciudadano que quiera entender mejor su entorno con datos."},
 {title:"Fuente",visual:'<div class="info-source-mark"><img src="assets/images/escudo-policia-nacional.png" alt="Escudo de la Policía Nacional de Colombia"><span><strong>SIEDCO</strong><small>Policía Nacional de Colombia</small></span></div>',text:`Los datos provienen del Sistema de Información Estadístico, Delincuencial, Contravencional y Operativo (SIEDCO), de la Policía Nacional. Aquí se suma la columna casos de ${CATALOGO.years[0]} a ${CATALOGO.years.at(-1)} para su consulta. SIEDCO consolida las denuncias y actuaciones registradas por la Policía en todo el país.`,link:"https://portalsiedco.policia.gov.co:4443/extensions/PortalPublico/index.html",linkLabel:"Visitar el portal oficial"},
 {title:"Cobertura",visual:mapaCobertura,text:`La base reúne ${fmtData(CATALOGO.totalCases)} casos entre ${CATALOGO.years[0]} y ${CATALOGO.years.at(-1)} y registra ${CATALOGO.crimeCount} delitos, agrupados en ${CATALOGO.categoryCount} categorías; la incautación de estupefacientes se mide en toneladas, no en casos. Incluye ${mapaDepartamentos.departments.length} departamentos y ${fmtData(zonaMunicipios.size)} municipios; en el mapa de Análisis puedes explorar los casos por departamento.`},
 {title:"Cómo leer los datos",visual:'<svg class="info-reading-icon" viewBox="0 0 120 90" aria-hidden="true"><path d="M12 75h96M22 68V47h17v21M52 68V29h17v39M82 68V15h17v53" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="7"></path><path d="m18 35 25-15 24 2 28-14" fill="none" stroke="var(--oro-d)" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"></path><circle cx="18" cy="35" r="4" fill="var(--oro-d)"></circle><circle cx="43" cy="20" r="4" fill="var(--oro-d)"></circle><circle cx="67" cy="22" r="4" fill="var(--oro-d)"></circle><circle cx="95" cy="8" r="4" fill="var(--oro-d)"></circle></svg>',text:`Cada cifra suma la columna casos de la base final. Los gráficos comparan los casos por delito y territorio, y bajo cada uno encontrarás una lectura con sus cifras clave. ${CATALOGO.yearCoverage?.at(-1)?.complete===false?`El periodo ${CATALOGO.yearCoverage.at(-1).year} incluye datos hasta ${MESES_COMPLETOS[CATALOGO.yearCoverage.at(-1).monthsAvailable.at(-1)-1]}, mes que está incompleto.`:""}`}
];
const RETRATO_PALETAS=["#d9b8a5","#c99e82","#e4c4a0","#b9856d","#d8aa83","#c8a9a0","#dfb994","#ae806b"];
// cada persona: nombre y, en las mujeres, el peinado de su retrato
const personas=(desc,lista,id="member")=>lista.map(([nombre,peinado])=>({id,nombre,peinado,desc}));
const integrantes=[
 ...personas("Líder del equipo",[["David Guzman"],["David Leal"]],"leader"),
 ...personas("Equipo Frontend",[["Silvana Fernandez","largo"],["Jariuna Causado","recogido"],["Kevin Rodriguez"],["Juan Cabarcas"],["Daniel Ramirez"],["Carlos Suarez"]]),
 ...personas("Equipo Backend",[["Jaider Romero"],["Neider Peñaranda"],["Francisco Ayala"],["Reinaldo Suarez"],["Luis Buzon"],["Luis Fontalvo"],["Sebastian Bornacelli"],["Jose Manga"],["Juan Sandoval"],["Cesar Pedroza"],["Eduardo Pasion"],["Kenn Narvaez"],["Jorge Barragan"],["Hector Astudillo"]])
].map((persona,index)=>({...persona,numero:String(index+1).padStart(2,"0"),tono:RETRATO_PALETAS[index%RETRATO_PALETAS.length]}));
// pelo detrás y delante de la cara, color de la ropa y detalles de cada retrato
const detallesMujer=color=>`<path d="M59 70q7-5 14 0M87 70q7-5 14 0" fill="none" stroke="#302b2a" stroke-width="2.4" stroke-linecap="round"/><circle cx="42" cy="93" r="4" fill="${color}"/><circle cx="118" cy="93" r="4" fill="${color}"/>`;
const RETRATOS={
 corto:{ropa:"#203d56",detras:"",detalles:"",
  delante:'<path d="M42 70c-4-36 14-54 41-53 28 1 40 22 34 52-9-5-16-16-19-27-12 13-31 19-56 18z" fill="#302b2a"/>'},
 largo:{ropa:"#9c7230",detalles:detallesMujer("#e6bf8b"),
  detras:'<path d="M80 17c-33 0-48 24-48 55 0 28-5 47-13 62 15 11 35 11 47 3h28c12 8 32 8 47-3-8-15-13-34-13-62 0-31-15-55-48-55z" fill="#302b2a"/>',
  delante:'<path d="M41 79c-5-36 12-58 39-58s44 22 39 58c-8-9-13-20-15-32-14 16-35 26-63 32z" fill="#302b2a"/>'},
 recogido:{ropa:"#7a3f4d",detalles:detallesMujer("#f7c76b"),
  detras:'<circle cx="80" cy="22" r="19" fill="#4a2f23"/><path d="M80 24c-31 0-45 22-45 50 0 14-2 24-8 33 12 6 24 3 30-5h46c6 8 18 11 30 5-6-9-8-19-8-33 0-28-14-50-45-50z" fill="#4a2f23"/>',
  delante:'<path d="M42 72c-3-30 13-47 38-47s41 17 38 47c-12-4-23-15-27-27-10 15-27 24-49 27z" fill="#4a2f23"/><path d="M66 31q14 7 28 0" fill="none" stroke="#f7c76b" stroke-width="4" stroke-linecap="round"/>'}
};
const instructores=[
 {id:"instructor",nombre:"Instructor Roymer",tono:"#c49a78",desc:"Instructor del proyecto."},
 {id:"instructor",nombre:"Instructor Miguel Olivares",tono:"#a77d68",desc:"Instructor del proyecto."}
];
// fotografías recibidas (copias web de scripts/optimizar_imagenes.py); quien aún no la envía conserva su retrato ilustrado
const FOTOS_EQUIPO=new Set(["carlos-suarez","cesar-pedroza","daniel-ramirez","david-leal","eduardo-pasion","jorge-barragan","juan-cabarcas","luis-buzon","luis-fontalvo","miguel-olivares","neider-penaranda","sebastian-bornacelli"]);
const archivoFoto=nombre=>sinTildes(nombre).toLowerCase().replace(/^instructor /,"").split(/\s+/).join("-");
// contacto de cada integrante: {tel:"300 000 0000",correo:"nombre@correo.com"}; quien no aparece muestra «Pendiente»
const CONTACTOS_EQUIPO={
 "David Guzman":{tel:"350 881 2279",correo:"davord@outlook.es"},
 "David Leal":{tel:"300 243 9364",correo:"davidunisimon94@gmail.com"},
 "Silvana Fernandez":{tel:"315 060 9676",correo:"silvana.patricia51006@gmail.com"},
 "Jariuna Causado":{tel:"301 143 3498",correo:"sjariuna@gmail.com"},
 "Kevin Rodriguez":{tel:"304 245 2487",correo:"karc2787@gmail.com"},
 "Juan Cabarcas":{tel:"300 991 9699",correo:"juancabarcasarmiento02@gmail.com"},
 "Daniel Ramirez":{tel:"300 321 8315",correo:"danielandresramirezramos04@gmail.com"},
 "Jaider Romero":{tel:"324 119 3690",correo:"jaider.romeroc238@gmail.com"},
 "Francisco Ayala":{tel:"324 834 1362",correo:"ayalaagamezf@gmail.com"},
 "Reinaldo Suarez":{tel:"300 601 5444",correo:"reynaldosuarez031@gmail.com"},
 "Luis Buzon":{tel:"301 791 4716",correo:"luisbuzonavendano@gmail.com"},
 "Luis Fontalvo":{tel:"300 975 8319",correo:"luisfontalvo2703@gmail.com"},
 "Sebastian Bornacelli":{tel:"318 381 7775",correo:"bornacellisebastian120@outlook.com"},
 "Juan Sandoval":{tel:"301 209 2322",correo:"davidcaballero3322@gmail.com"},
 "Cesar Pedroza":{tel:"300 235 4737",correo:"cesarpedroza778@gmail.com"},
 "Eduardo Pasion":{tel:"304 680 4687",correo:"eduardopasion20@gmail.com"},
 "Jorge Barragan":{tel:"301 824 9357",correo:"jorgesantiagobg28@gmail.com"}
};
const enlaceContacto=(tipo,valor)=>{
 if(!valor)return'<span class="eqb-pendiente">Pendiente</span>';
 const href=tipo==="tel"?`tel:${String(valor).replace(/[^\d+]/g,"")}`:`mailto:${valor}`;
 return`<a href="${htmlSeguro(href)}" tabindex="-1">${htmlSeguro(valor).replace("@","<wbr>@")}</a>`;
};
const retratoIlustrado=e=>{
 const retrato=RETRATOS[e.peinado||"corto"];
 return`<figure class="team-portrait" style="--portrait-tone:${e.tono}">
  <svg viewBox="0 0 160 160" role="img" aria-label="Avatar ilustrado de ${htmlSeguro(e.nombre)}">
   <rect width="160" height="160" rx="28" fill="#e9dccb"/>
   ${retrato.detras}
   <path d="M25 160c3-31 23-48 55-48s52 17 55 48" fill="${retrato.ropa}"/>
   <path d="M63 105h34v27c-8 9-26 9-34 0z" fill="${e.tono}"/>
   <ellipse cx="80" cy="73" rx="38" ry="45" fill="${e.tono}"/>
   ${retrato.delante}${retrato.detalles}
   <ellipse cx="66" cy="77" rx="3.5" ry="4" fill="#203d56"/>
   <ellipse cx="94" cy="77" rx="3.5" ry="4" fill="#203d56"/>
   <path class="team-mouth-neutral" d="M68 97h24"/>
   <path class="team-mouth-smile" d="M67 93q13 17 26 0"/>
  </svg>
 </figure>`;
};
// la tarjeta se voltea al hacer clic (o Enter/Espacio) y muestra el teléfono y el correo
const tarjetaEquipo=e=>{
 const archivo=archivoFoto(e.nombre),foto=FOTOS_EQUIPO.has(archivo);
 const contacto=CONTACTOS_EQUIPO[e.nombre]||{};
 const nombre=htmlSeguro(e.nombre);
 const indice=e.numero?`<span class="team-index" aria-label="Número ${Number(e.numero)}">${e.numero}</span>`:'<span class="team-index" aria-hidden="true">I</span>';
 const imagen=foto?`<figure class="team-portrait team-foto"><img src="assets/images/web/equipo/${archivo}.webp" alt="Fotografía de ${htmlSeguro(e.nombre.replace(/^Instructor /,""))}" width="360" height="360" loading="lazy" decoding="async"></figure>`:retratoIlustrado(e);
 return`<article class="eqb ${e.id}${foto?" con-foto":""}" role="listitem" tabindex="0" aria-label="${nombre}. ${htmlSeguro(e.desc)}.${foto?"":" Retrato ilustrado provisional."} Pulsa para ver su contacto.">
 <div class="eqb-frente">${imagen}${indice}<h3>${nombre}</h3><p class="d">${htmlSeguro(e.desc)}</p></div>
 <div class="eqb-dorso" aria-hidden="true">
  <h3>${nombre}</h3><p class="d">${htmlSeguro(e.desc)}</p>
  <dl class="eqb-contacto">
   <div><dt>Teléfono</dt><dd>${enlaceContacto("tel",contacto.tel)}</dd></div>
   <div><dt>Correo</dt><dd>${enlaceContacto("correo",contacto.correo)}</dd></div>
  </dl>
  <span class="eqb-volver" aria-hidden="true">↺ Volver</span>
 </div>
</article>`;
};
const grupoEquipo=(id,titulo,items,clase="")=>`<section class="team-group" aria-labelledby="${id}">
 <h3 id="${id}">${titulo}</h3>
 <div class="team-cards ${clase}" role="list">${items.map(tarjetaEquipo).join("")}</div>
</section>`;
document.getElementById("eq").innerHTML=[
 grupoEquipo("team-instructors-title","Instructores",instructores,"team-instructors"),
 grupoEquipo("team-leaders-title","Liderazgo",integrantes.slice(0,2),"team-leaders"),
 grupoEquipo("team-frontend-title","Frontend",integrantes.slice(2,8),"team-frontend"),
 grupoEquipo("team-backend-title","Backend",integrantes.slice(8),"team-backend")
].join("");
const teamList=document.getElementById("eq");
teamList.addEventListener("pointerover",event=>{
 const card=event.target.closest(".eqb");
 if(card)card.classList.add("is-active");
});
teamList.addEventListener("pointerout",event=>{
 const card=event.target.closest(".eqb");
 if(card&&!card.contains(event.relatedTarget))card.classList.remove("is-active");
});
const voltearTarjeta=card=>{
 const volteada=card.classList.toggle("volteada");
 card.querySelector(".eqb-frente").setAttribute("aria-hidden",String(volteada));
 const dorso=card.querySelector(".eqb-dorso");dorso.setAttribute("aria-hidden",String(!volteada));
 dorso.querySelectorAll("a").forEach(a=>a.tabIndex=volteada?0:-1);
};
teamList.addEventListener("click",event=>{
 const card=event.target.closest(".eqb");
 if(card&&!event.target.closest("a"))voltearTarjeta(card);
});
teamList.addEventListener("keydown",event=>{
 if(!event.target.matches(".eqb")||!["Enter"," "].includes(event.key))return;
 event.preventDefault();voltearTarjeta(event.target);
});
teamList.addEventListener("focusin",event=>{
 const card=event.target.closest(".eqb");
 if(card)card.classList.add("is-active");
});
teamList.addEventListener("focusout",event=>{
 const card=event.target.closest(".eqb");
 if(card&&!card.contains(event.relatedTarget))card.classList.remove("is-active");
});
document.getElementById("info").innerHTML=INFO.map((item,k)=>`<article class="info-card" style="--k:${k}"><div class="info-card-visual">${item.visual}</div><h3>${htmlSeguro(item.title)}</h3><p>${htmlSeguro(item.text)}</p>${item.link?`<a class="info-source-link" href="${htmlSeguro(item.link)}" target="_blank" rel="noopener noreferrer">${htmlSeguro(item.linkLabel)}</a>`:""}</article>`).join("");
function contar(el){
 const n=+el.dataset.n,s=el.dataset.s||"",t0=performance.now();
 (function f(t1){const p=Math.min((t1-t0)/1500,1);el.textContent=Math.round(n*(1-Math.pow(1-p,3))).toLocaleString("es-CO")+s;if(p<1)requestAnimationFrame(f)})(t0);
}
const DASHBOARD_URL="https://app.powerbi.com/view?r=eyJrIjoiNGRhNzYzYTEtODI2Zi00NjUyLTk5MTYtYTc1NjRkMmYzMTMzIiwidCI6ImNiYzJjMzgxLTJmMmUtNGQ5My05MWQxLTUwNmM5MzE2YWNlNyIsImMiOjR9";
let dashListo=false;
function cargarInforme({url,frameId,placeholderId,actionsId,title,fullscreenId}){
 const frame=document.getElementById(frameId),placeholder=document.getElementById(placeholderId),actions=document.getElementById(actionsId);
 const loading=document.createElement("div");loading.className="dbl";loading.textContent="Cargando informe…";
 const iframe=document.createElement("iframe");iframe.title=title;iframe.src=url;
 iframe.setAttribute("loading","lazy");
 iframe.setAttribute("allowfullscreen","true");iframe.setAttribute("frameborder","0");iframe.setAttribute("referrerpolicy","no-referrer-when-downgrade");
 const loadingTimer=setTimeout(()=>{
  if(loading.isConnected)loading.textContent="El informe no cargó aquí. Usa «Abrir en otra pestaña».";
 },5000);
 iframe.addEventListener("load",()=>{clearTimeout(loadingTimer);loading.remove()},{once:true});
 placeholder.remove();frame.append(iframe,loading);
 const openLink=document.createElement("a");openLink.href=url;openLink.target="_blank";openLink.rel="noopener noreferrer";openLink.textContent="Abrir en otra pestaña";
 if(fullscreenId){
  const fullscreen=document.createElement("button");fullscreen.type="button";fullscreen.id=fullscreenId;fullscreen.textContent="Pantalla completa";
  fullscreen.addEventListener("click",()=>{const request=frame.requestFullscreen||frame.webkitRequestFullscreen;if(request)request.call(frame)});
  actions.append(fullscreen);
 }
 actions.append(openLink);
}
function cargarDash(){
 if(dashListo)return;dashListo=true;
 cargarInforme({url:DASHBOARD_URL,frameId:"dbf",placeholderId:"dbv",actionsId:"dbt",title:"Dashboard de Indecol",fullscreenId:"dbfs"});
}
// carrusel del inicio: una imagen para cada categoría del catálogo
const CATEGORY_CAROUSEL={
 "control-de-armas-sustancias-y-capturas":{
  label:"Control de armas, sustancias y capturas",src:"assets/images/portada-02.jpg",position:"50% 48%",alt:"Paquetes incautados durante un operativo"
 },
 "delitos-contra-bienes-y-recursos":{
  label:"Delitos contra bienes y recursos",src:"assets/images/portada-06.jpg",position:"50% 48%",alt:"Carga comercial bajo inspección"
 },
 "delitos-contra-la-vida-e-integridad":{
  label:"Delitos contra la vida e integridad",src:"assets/images/portada-03.jpg",position:"52% 50%",alt:"Una persona enfrenta un robo junto a su vehículo"
 },
 "delitos-informaticos-y-propiedad-intelectual":{
  label:"Delitos informáticos y propiedad intelectual",src:"assets/images/categoria-digital.jpg",position:"68% 50%",alt:"Persona frente a pantallas con elementos de seguridad digital y derechos de autor"
 },
 "gestion-y-funcion-publica":{
  label:"Gestión y función pública",src:"assets/images/portada-01.jpg",position:"52% 35%",alt:"Estatua de la justicia frente a un edificio"
 },
 "libertad-movilidad-humana-y-secuestros":{
  label:"Libertad, movilidad humana y secuestros",src:"assets/images/portada-05.jpg",position:"52% 42%",alt:"Carteles de búsqueda de personas desaparecidas"
 },
 "modalidades-de-hurtos":{
  label:"Modalidades de hurtos",src:"assets/images/portada-04.jpg",position:"50% 38%",alt:"Robo de pertenencias personales"
 },
 "proteccion-ambiental-y-animal":{
  label:"Protección ambiental y animal",src:"assets/images/categoria-ambiental.jpg",position:"50% 50%",alt:"Voluntarios protegen el bosque y ayudan a la fauna silvestre"
 },
 "vehiculos-y-transito":{
  label:"Vehículos y tránsito",src:"assets/images/portada-07.jpg",position:"52% 50%",alt:"Patio con motocicletas recuperadas"
 }
};
const CRIME_IMAGE_FILE_OVERRIDES=new Map([
 ["Capturas","CAPTURAS COLOMBIA.jpg"],
 ["Incautacion Armas de Fuego","INCAUTACION ARMAS COLOMBIA.jpg"],
 ["Incautacion de Estupefacientes","INCAUTACION DROGAS COLOMBIA.jpg"],
 ["Hurto a Motocicletas","- Hurto a Motocicletas.jpg"],
 ["Hurto a Personas","- Hurto a Personas.jpg"]
]);
// copias livianas generadas con scripts/optimizar_imagenes.py
function rutaImagenDelito(crime,carpeta="delitos"){
 const filename=CRIME_IMAGE_FILE_OVERRIDES.get(crime.rawName)||`${crime.rawName}.jpg`;
 return new URL(`assets/images/web/${carpeta}/${filename.replace(/\.jpg$/,".webp")}`,document.baseURI).href;
}
function visualDelitos(source,description){
 return `<div class="data-hero-visual" role="img" aria-label="${htmlSeguro(description)}" style="--category-image:url('${htmlSeguro(source)}')"></div>`;
}
function visualCategoria(category){
 const source=new URL(`assets/images/web/categorias/${category.rawName}.webp`,document.baseURI).href;
 return visualDelitos(source,`Imagen de la categoría ${category.name}`);
}
function visualDelito(category,crime){
 return visualDelitos(rutaImagenDelito(crime),`Imagen de ${crime.name}, categoría ${category.name}`);
}
const heroCarousel=document.getElementById("heroCarousel");
const categoryLabel=document.getElementById("carouselCategory");
const pts=document.getElementById("dots");
const sds=CATEGORIAS.map((category,index)=>{
 const image=CATEGORY_CAROUSEL[category.id];
 if(!image)throw new Error(`Falta la imagen del carrusel para la categoría ${category.name}.`);
 const slide=document.createElement("div");
 slide.className=`sd${index===0?" on":""}`;
 slide.setAttribute("aria-hidden",String(index!==0));
 if(index===0)slide.style.backgroundImage=`url("${image.src}")`;
 slide.style.setProperty("--bp",image.position);
 slide.setAttribute("aria-label",`${image.label}: ${image.alt}`);
 heroCarousel.append(slide);
 return slide;
});
let cur=0,tmr;
pts.innerHTML=CATEGORIAS.map(category=>`<button type="button" aria-label="Ver categoría: ${htmlSeguro(category.name)}"><i></i></button>`).join("");
pts.children[0].classList.add("on");
pts.children[0].setAttribute("aria-current","true");
categoryLabel.textContent=CATEGORY_CAROUSEL[CATEGORIAS[0].id].label;
heroCarousel.setAttribute("aria-label",`Categoría destacada: ${CATEGORY_CAROUSEL[CATEGORIAS[0].id].label}. ${CATEGORY_CAROUSEL[CATEGORIAS[0].id].alt}`);
function ver(i){
 if(i===cur)return;
 const image=CATEGORY_CAROUSEL[CATEGORIAS[i].id];
 if(!sds[i].dataset.imageLoaded){sds[i].style.backgroundImage=`url("${image.src}")`;sds[i].dataset.imageLoaded="true"}
 const o=sds[cur];o.classList.remove("on");o.classList.add("out");setTimeout(()=>o.classList.remove("out"),1600);
 o.setAttribute("aria-hidden","true");
 pts.children[cur].classList.remove("on");pts.children[cur].removeAttribute("aria-current");
 cur=i;sds[i].classList.add("on");sds[i].setAttribute("aria-hidden","false");pts.children[i].classList.add("on");pts.children[i].setAttribute("aria-current","true");
 categoryLabel.textContent=CATEGORY_CAROUSEL[CATEGORIAS[i].id].label;
 heroCarousel.setAttribute("aria-label",`Categoría destacada: ${CATEGORY_CAROUSEL[CATEGORIAS[i].id].label}. ${CATEGORY_CAROUSEL[CATEGORIAS[i].id].alt}`);
}
function auto(){
 clearInterval(tmr);
 if(movimientoReducido.matches)return;
 tmr=setInterval(()=>ver((cur+1)%sds.length),5000);
}
[...pts.children].forEach((b,i)=>b.addEventListener("click",()=>{ver(i);auto()}));
auto();
historiaDelictiva();
renderGuia();
renderJovenes();
const footerTemplate=document.getElementById("siteFooterTemplate");
document.querySelectorAll(".pg").forEach(section=>section.append(footerTemplate.content.cloneNode(true)));
const pages=[...document.querySelectorAll(".pg")],links=[...document.querySelectorAll("nav .links a")];
const nav=document.querySelector("nav"),navToggle=document.getElementById("navToggle");
const cerrarMenuNavegacion=()=>{nav.classList.remove("open");navToggle.setAttribute("aria-expanded","false");navToggle.setAttribute("aria-label","Abrir menú de navegación")};
navToggle.addEventListener("click",()=>{
 const open=nav.classList.toggle("open");
 navToggle.setAttribute("aria-expanded",String(open));
 navToggle.setAttribute("aria-label",open?"Cerrar menú de navegación":"Abrir menú de navegación");
});
links.forEach(link=>link.addEventListener("click",cerrarMenuNavegacion));
document.addEventListener("keydown",event=>{if(event.key==="Escape")cerrarMenuNavegacion()});
let ultimoDestino="";
function ruta(forzar){
 let raw=typeof forzar==="string"?forzar:location.hash.slice(1);
 let [base,sel,sub]=raw.split("/").map(part=>{
  try{return decodeURIComponent(part||"")}catch{return part||""}
 });
 if(DELITO_POR_ID.has(base)){sub=base;sel=DELITO_POR_ID.get(base).category.id;base="delitos"}
 let pg=pages.find(p=>p.id===base),ancla=null;
 if(!pg){ancla=document.getElementById(base);pg=pages[0]}
 const mismo=pg.id==="delitos"&&pg.classList.contains("active");
 if(!mismo){pages.forEach(p=>{p.classList.remove("active","in")});void pg.offsetWidth;pg.classList.add("active","in");window.scrollTo(0,0)}
 else if(pg.id==="delitos"&&ultimoDestino!==raw)window.scrollTo({top:0,behavior:"instant"});
 if(pg.id==="dashboard")cargarDash();
 links.forEach(a=>a.classList.toggle("act",a.getAttribute("href")==="#"+pg.id));
 if(pg.id==="delitos"){
  if(sub)paginaDelito(sel,sub);
  else if(DELITO_POR_ID.has(sel)){
   const crime=DELITO_POR_ID.get(sel);
   paginaDelito(crime.category.id,crime.id);
  }else paginaCategoria(sel||CATEGORIAS[0]?.id);
 }
 else{
  // Igual que en Delitos: cada visita a la página vuelve a reproducir las animaciones de sus gráficos.
  animarAnalisis(pg,true);
  pg.querySelectorAll("[data-n]").forEach(contar);
  if(ancla&&pg.contains(ancla))setTimeout(()=>ancla.scrollIntoView({behavior:"smooth"}),50)
 }
 mostrarAlBajar(pg,!mismo);
 ultimoDestino=raw;
}
document.addEventListener("click",e=>{
 const a=e.target.closest&&e.target.closest('a[href^="#"]');
 if(!a||a.hasAttribute("data-menu"))return;
 const h=a.getAttribute("href");if(h.length<2)return;
 e.preventDefault();ruta(h.slice(1));
 try{history.pushState(null,"",h)}catch(x){}
});
addEventListener("hashchange",()=>ruta());addEventListener("popstate",()=>ruta());ruta();

// ===== introducción: el total debe salir de la base de datos del proyecto =====
const INTRO={desde:CATALOGO.years[0]||2020,total:CATALOGO.totalCases};
(function(){
 const MAPA={"w":722,"h":1000,"ring":[216,752,190,738,161,718,144,728,93,720,79,694,68,695,8,661,0,642,22,638,20,608,34,586,63,582,88,544,111,513,89,499,100,464,87,410,100,394,90,343,66,312,74,282,93,287,104,269,90,234,98,225,128,227,173,185,198,179,198,159,209,109,243,81,281,80,286,67,332,72,379,42,402,29,431,0,452,4,468,19,456,39,418,50,403,79,380,97,363,119,355,161,339,196,369,200,377,228,390,241,395,265,388,287,390,300,405,305,419,325,495,320,530,327,572,379,596,372,639,375,673,369,694,379,683,411,670,431,665,474,677,514,694,532,696,545,666,575,688,588,704,609,722,668,710,676,699,640,682,621,663,642,547,641,547,678,582,684,580,707,568,701,535,711,534,754,561,776,570,810,569,836,542,1000,512,968,494,967,533,906,487,878,451,883,430,873,397,889,353,881,318,818,290,803,271,775,231,747,216,752],"dots":[540,847,164,518,480,841,188,236,238,732,29,648,225,203,542,658,132,654,510,670,541,795,455,533,540,829,370,693,476,710,374,517,333,163,531,689,443,872,242,494,607,479,292,348,290,118,412,650,505,877,671,591,105,283,436,824,395,63,254,585,179,327,493,693,442,506,437,651,237,241,482,578,457,15,61,661,665,484,118,695,598,404,581,416,226,567,253,532,591,432,180,266,325,269,527,649,393,700,327,300,170,247,467,549,426,492,423,24,471,800,653,545,391,525,348,367,247,265,346,141,435,689,318,183,187,693,393,549,659,443,349,617,372,618,482,458,123,318,434,10,664,402,476,362,490,815,552,573,343,503,174,440,180,422,220,324,650,588,114,300,406,350,333,575,268,595,558,508,654,383,537,379,294,611,445,850,383,816,361,668,651,501,143,220,239,646,508,827,540,899,28,668,229,276,73,575,192,642,80,307,325,140,415,560,423,664,414,779,550,364,589,453,212,578,527,578,226,255,465,498,283,399,284,507,391,717,708,657,502,594,403,671,234,544,343,819,379,875,457,746,55,624,488,609,510,636,514,763,458,825,331,237,175,390,365,319,433,550,328,339,478,742,528,616,327,318,261,500,137,387,339,840,415,826,491,428,437,457,194,466,353,571,359,553,480,379,131,720,450,475,439,781,118,512,246,349,481,632,130,582,315,773,414,880,395,314,514,860,350,864,533,921,219,381,541,413,574,699,527,670,497,762,182,515,90,626,440,736,138,302,260,428,357,383,205,215,372,400,90,559,234,151,141,319,461,372,585,634,507,806,295,73,234,469,164,598,253,549,387,366,87,594,495,390,369,485,632,640,265,303,327,533,112,716,345,286,569,523,310,166,317,677,442,33,243,109,285,269,700,638,225,305,608,586,250,705,182,293,445,432,447,766,247,91,106,228,377,677,323,438,157,369,336,207,149,243,327,458,47,645,572,618,210,711,529,451,512,447,302,757,319,706,402,491,487,675,459,699,102,604,346,259,548,556,323,751,562,389,145,710,240,606,152,435,668,564,417,397,585,575,268,340,8,645,390,455,295,155,232,407,267,388,226,628,204,332,501,324,130,250,514,394,299,409,594,373,641,421,153,623,647,562,189,717,181,310,480,341,502,845,267,566,397,883,310,493,399,80,293,137,386,497,534,509,572,460,185,481,296,283,305,554,198,262,235,518,601,527,588,472,96,361,554,617,639,522,346,684,592,509,509,966,289,446,118,632,161,546,506,564,453,356,33,626,325,386,304,698,691,617,69,598,101,447,21,610,557,802,617,533,141,488,384,754,145,505,679,391,500,472,322,516,679,549,209,289,426,435,615,618,249,142,347,424,519,729,127,232,364,720,458,784,125,602,366,642,255,375,176,574,106,254,159,227,93,431,270,620,505,498,137,461,280,224,491,554,279,251,292,741,419,597,495,710,307,659,400,440,533,743,357,835,195,565,389,336,455,418,214,441,556,704,359,220,399,602,644,627,283,171,139,364,254,675,455,725,271,734,255,639,227,586,623,575,662,634,201,415,337,788,379,583,279,669,289,688,161,417,672,372,223,105,47,590,560,890,260,765,244,421,380,238,517,529,524,556,242,750,217,545,455,394,76,324,508,612,316,116,207,145,569,824,631,379,574,548,460,636,263,123,530,778,679,519,452,681,317,620,409,373,578,498,306,455,625,486,442,708,169,630,109,672,618,414,189,367,430,620,136,537,281,326,468,879,406,760,352,91,427,861,439,582,186,202,513,483,477,596,138,284,418,326,106,393,134,412,596,619,443,807,517,354,264,475,481,779,378,98,438,328,488,525,425,44,370,252,615,639,117,432,497,653,200,619,689,595,562,842,223,603,288,487,330,552,679,412,232,663,275,712,349,71,284,304,553,536,95,704,267,97,97,327,122,267,316,725,134,435,154,452,511,426,148,663,362,768,255,458,305,437,342,664,544,678,192,399,425,801,454,657,307,338,413,418,215,497,431,345,665,609,344,589,548,868,355,797,262,282,466,444,542,478,187,666,373,465,237,189,366,367,227,169,423,529,467,765,539,431,273,529,543,636,173,650,309,637,609,552,142,638,83,656,579,592,503,737,197,500,336,484,530,812,224,137,97,309,389,841,630,555,385,386,157,400,592,559,317,421,268,447,411,728,400,574,561,480,155,340,223,357,144,608,121,344,551,780,200,525,328,809,252,327,419,456,454,563,299,524,263,197,303,257,40,609,362,112,374,600,380,564,309,600,500,365,400,797,351,465,478,860,385,779,389,276,346,174,383,650,469,405,293,470,340,400,196,738,160,312,474,658,471,515,369,54,274,641,663,528,215,739,342,722,427,758,200,162,189,546,221,691,484,496,283,763,83,289,647,473,265,163,342,223,337,119,512,691,198,184,152,684,376,434,530,713,87,683,362,532,102,344,560,640,298,102,363,852,327,88,306,309,563,426,150,263,310,86,380,76,167,203,254,245,359,300,412,700,218,422,288,791,455,603,364,746,221,648,364,419,404,849,285,550,160,291,245,439,255,722,528,339,238,223,212,459,303,583,101,650,344,333,116,365,403,628,372,339,364,272,545,599,247,393,169,461,205,662,613,380,534,976,106,573,163,705,438,380,124,473,184,599,202,351,282,86,75,634,503,787,152,581,281,420,314,228,374,292,218,480,315,202,116,410,467,616,320,367,272,685,220,233,206,306,232,711,616,510,317,791,204,242,118,535,636,601,513,945,208,117,275,144,293,238,309,394,277,365,168,485,398,406,297,201,110,489,625,449,535,537,407,508,332,641,361,444,182,347,537,945,134,554]};
 const $=id=>document.getElementById(id),el=$("ix");if(!el)return;
 const fmt=n=>Math.round(n).toLocaleString("es-CO"),cv=$("ixC"),cx=cv.getContext("2d"),cam=$("ixCam"),num=$("ixNum"),cnt=$("ixCnt"),st=$("ixSt");
 const T={ini:.8,cuenta:7.2,imp:8.0,cards:10.0,b:[10.0,10.8,11.6,12.4,13.2],txt:14.8,col:18.6,pt:20.2,logo:20.5,sub:22.3,fin:25.0},NT=140,EXP=2.4,NY=CATALOGO.years.length||1;
 const total=INTRO.total;
 // celulares, tabletas y equipos modestos usan la misma secuencia con efectos más baratos
 const LIGERO=matchMedia("(pointer:coarse),(max-width:900px)").matches||(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
 const NC=LIGERO?64:104;
 el.classList.toggle("ix-lite",LIGERO);
 const aniosIntro=CATALOGO.years.length?CATALOGO.years:[INTRO.desde];
 let tm=[],raf=0,t0=0,tp=0,ac=null,mg=null,rv=null,ruido=null,silen=false,fin=false,corre=false,dpr=1,W=0,H=0,cards=[],dim=0,cierreConError=false,focoAnterior=null;
 const ys=[];for(let i=0;i<NY;i++){const d=document.createElement("span");d.className="ix-y";d.textContent=CATALOGO.years[i]??INTRO.desde;$("ixYs").appendChild(d);ys.push(d)}
 $("ixLogo").src=$("ixLg2").src="assets/images/logo-principal.png";
 function rnd(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 const R=rnd(11);
 // Tarjetas con los delitos del catálogo + tarjetas vacías de fondo.
 const orden=Array.from({length:DELITOS.length},(_,i)=>i).sort(()=>R()-.5);
 for(let i=0;i<Math.max(NC,DELITOS.length);i++){const nm=i<DELITOS.length,c=document.createElement("div");c.className="ix-c "+(nm?"":"gh ")+"v"+(i%4);
  c.innerHTML=nm?'<small>'+String(i+1).padStart(2,"0")+'</small><b>'+DELITOS[orden[i]].nombre+'</b><s></s><s></s><s></s>':'<s></s><s></s><s></s>';st.appendChild(c);
  cards.push({el:c,nm:nm,born:-1,x:0,y:0,z0:-1300,zt:0,r:R()*60-30,vr:R()*16-8,ry:R()*50-25,rx:R()*30-15,lvl:0,vz:R()*40-20})}
 function resize(){dpr=Math.min(window.devicePixelRatio||1,LIGERO?1.25:2);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+"px";cv.style.height=H+"px";
  const rx=W<700?40:39,ry=W<700?27:35;ys.forEach((y,i)=>{const a=-Math.PI/2+i/NY*2*Math.PI;y.style.left=(50+Math.cos(a)*rx)+"%";y.style.top=(50+Math.sin(a)*ry)+"%"})}
 addEventListener("resize",resize);
 function nacer(i,t){const c=cards[i];c.born=t;c.x=(R()*2-1)*W*.46;c.y=(R()*2-1)*H*.4;c.zt=-200+R()*470;c.z0=-1400}
 function ola(k){const c=[1,3,4,8,18][k];let n=0;for(let i=0;i<DELITOS.length&&n<c;i++)if(cards[i].born<0){nacer(i,(performance.now()-t0)/1000);n++}
  $("ixCcN").textContent=[1,4,8,16,DELITOS.length][k];$("ixCcL").textContent=k?"delitos":"delito";
  const w=$("ixWd"),pal=["Hurto.","Homicidio.","Estafa.","Extorsión.","Secuestro."];w.textContent=pal[k];w.style.left=(8+R()*38)+"vw";w.style.top=(18+R()*36)+"%";w.classList.remove("on");void w.offsetWidth;w.classList.add("on");
  if(k===3)for(let i=DELITOS.length;i<cards.length;i++)cards[i].nac=T.b[3]+(i-DELITOS.length)/(cards.length-DELITOS.length)*(T.txt-T.b[3]+1.2)}
 function dibujar(f,tt){cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);
  const s=Math.min(H*.82/MAPA.h,W*.92/MAPA.w),ox=(W-MAPA.w*s)/2,oy=(H-MAPA.h*s)/2,Rg=MAPA.ring;
  cx.beginPath();for(let i=0;i<Rg.length;i+=2){const x=ox+Rg[i]*s,y=oy+Rg[i+1]*s;i?cx.lineTo(x,y):cx.moveTo(x,y)}cx.closePath();
  cx.fillStyle="rgba(230,191,139,.04)";cx.fill();cx.strokeStyle="rgba(230,191,139,.3)";cx.lineWidth=1.2;cx.stroke();
  const n=Math.floor(f*MAPA.dots.length/2);
  const puntos=(desde,hasta,radio,color,alfa)=>{cx.globalAlpha=alfa;cx.fillStyle=color;cx.beginPath();
   for(let i=desde;i<hasta;i++){const x=ox+MAPA.dots[2*i]*s,y=oy+MAPA.dots[2*i+1]*s;cx.moveTo(x+radio,y);cx.arc(x,y,radio,0,6.283)}cx.fill()};
  const recientes=Math.max(0,n-29);puntos(0,recientes,2.1,"#E6BF8B",.6);puntos(recientes,n,3,"#F0E2CF",1);
  cx.globalAlpha=1;cx.fillStyle="rgba(240,226,207,.14)";
  for(let i=0;i<44;i++){const px=(i*97%100)/100*W,py=(((i*53%100)/100*H-tt*(6+i%4*3))%H+H)%H;cx.fillRect(px,py,1.6,1.6)}}
 function tarjetas(t,dt){
  const col=Math.max(0,Math.min((t-T.col)/(T.pt-T.col),1)),e=col*col*(3-2*col);
  if(t>=T.txt&&dim<.85)dim=Math.min(.85,dim+dt*.9);
  cards.forEach((c,i)=>{if(c.nac!==undefined&&c.born<0&&t>=c.nac)nacer(i,t);if(c.born<0||c.fuera)return;
   const age=t-c.born,k=Math.min(age/1.7,1),ez=1-Math.pow(1-k,3);let z=c.z0+(c.zt-c.z0)*ez+c.vz*Math.max(0,age-1.7);
   c.r+=c.vr*dt;let x=c.x,y=c.y;
   if(col>0){const a=e*2.6,cs=Math.cos(a),sn=Math.sin(a),px=x*(1-e),py=y*(1-e);x=px*cs-py*sn;y=px*sn+py*cs;z-=e*900}
   let op=Math.min(1,age/.5)*(c.nm?1:.55)*(1-dim*(c.nm?.88:.7))*(col>0?(1-e):1);if(col>=1)op=0;
   c.el.style.opacity=op.toFixed(3);
   if(col>=1){c.fuera=true;return}
   c.el.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,"+z.toFixed(1)+"px) rotateX("+c.rx.toFixed(1)+"deg) rotateY("+(c.ry+age*6).toFixed(1)+"deg) rotateZ("+c.r.toFixed(1)+"deg)";
   const l=z>220?2:z>40?1:0;if(l!==c.lvl){c.lvl=l;c.el.classList.toggle("b1",l===1);c.el.classList.toggle("b2",l===2)}});
  const pt=$("ixPt");if(col>0&&t<T.pt+.05){pt.style.opacity=Math.min(1,Math.max(0,(e-.55)/.45));pt.style.transform="scale("+(1+e*1.6)+")"}}
 let ult=0;
 function loop(now){if(!corre)return;const t=(now-t0)/1000,dt=Math.min(.05,(now-ult)/1000||.016);ult=now;let f=0,p=0;
  if(t>=T.ini){p=Math.min((t-T.ini)/T.cuenta,1);f=Math.pow(p,EXP)}
  if(t>=T.imp){f=1;p=1;if(!fin)impacto()}
  if(t<T.cards){num.textContent=fmt(f*total);$("ixLi").style.width=(f*100)+"%"}
  if(!fin){const yy=aniosIntro[Math.min(aniosIntro.length-1,Math.floor(f*aniosIntro.length))];$("ixLab").textContent=t>=T.ini?yy:INTRO.desde;
   ys.forEach((y,i)=>{y.classList.toggle("on",f>=i/NY);y.classList.toggle("cur",aniosIntro[i]===yy&&f>0)});
   const sh=Math.pow(p,3)*5;cam.style.transform="translate("+((Math.random()-.5)*sh)+"px,"+((Math.random()-.5)*sh)+"px) scale("+(1+.2*p)+")"}
  if(t<T.cards||t<T.cards+1.5)dibujar(f,t);
  if(t>=T.cards)tarjetas(t,dt);
  if(t<T.pt+.5)raf=requestAnimationFrame(loop)}
 function impacto(){fin=true;el.classList.add("fin");$("ixLab").textContent="CASOS ACUMULADOS";ys.forEach(y=>y.classList.remove("cur"));
  $("ixFl").classList.remove("go");void $("ixFl").offsetWidth;$("ixFl").classList.add("go");
  cam.style.transition="transform 1.3s cubic-bezier(.2,.8,.2,1)";cam.style.transform="scale(1)"}
 function en(seg,fn){tm.push(setTimeout(fn,seg*1000))}
 // ---- sonido sintetizado (fondo + bajo + pulsos, al estilo del video) ----
 // volumen general y corte de agudos: bajos a propósito para que no moleste con audífonos
 const VOLUMEN=.34,CORTE_AGUDOS=3800;
 function initAudio(){try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){ac=null;return}
  mg=ac.createGain();mg.gain.value=silen?0:VOLUMEN;const sv=ac.createBiquadFilter(),c=ac.createDynamicsCompressor();sv.type="lowpass";sv.frequency.value=CORTE_AGUDOS;sv.Q.value=.5;mg.connect(sv);sv.connect(c);c.connect(ac.destination);
  const canales=LIGERO?1:2,L=Math.floor(ac.sampleRate*(LIGERO?1.2:2.8)),ir=ac.createBuffer(canales,L,ac.sampleRate);for(let k=0;k<canales;k++){const d=ir.getChannelData(k);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,2.4)}
  rv=ac.createConvolver();rv.buffer=ir;const rg=ac.createGain();rg.gain.value=.55;rv.connect(rg);rg.connect(mg);
  const N=ac.sampleRate*2,nb=ac.createBuffer(1,N,ac.sampleRate),d=nb.getChannelData(0);for(let i=0;i<N;i++)d[i]=Math.random()*2-1;ruido=nb}
 function tono(tipo,f,t,d,v,dest,f2){const o=ac.createOscillator(),g=ac.createGain();o.type=tipo;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(dest||mg);o.start(t);o.stop(t+d+.05)}
 function nz(t,d){const s=ac.createBufferSource();s.buffer=ruido;s.loop=true;s.start(t);s.stop(t+d);return s}
 function barrido(t,d,f1,f2,v){const s=nz(t,d),bp=ac.createBiquadFilter(),g=ac.createGain();bp.type="bandpass";bp.Q.value=1.1;bp.frequency.setValueAtTime(f1,t);bp.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+d*.5);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(bp);bp.connect(g);g.connect(mg);g.connect(rv)}
 function boom(t,v){tono("sine",140,t,1.6,v,mg,34);const s=nz(t,1.6),lq=ac.createBiquadFilter(),g=ac.createGain();lq.type="lowpass";lq.frequency.setValueAtTime(3200,t);lq.frequency.exponentialRampToValueAtTime(160,t+1.5);
  g.gain.setValueAtTime(v*.55,t);g.gain.exponentialRampToValueAtTime(.0001,t+1.5);s.connect(lq);lq.connect(g);g.connect(mg);g.connect(rv)}
 function sonar(){const b=ac.currentTime+.12,fin2=b+T.fin+5;
  // tono de fondo constante (≈554 Hz) con leve coro
  [554.37,556.4,277.2].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),lp=ac.createBiquadFilter();o.type=i===2?"sine":"triangle";o.frequency.value=f;lp.type="lowpass";lp.frequency.value=900;
   g.gain.setValueAtTime(.0001,b);g.gain.linearRampToValueAtTime(i===2?.03:.022,b+3.5);g.gain.setValueAtTime(i===2?.03:.022,b+T.pt-.05);g.gain.linearRampToValueAtTime(.0001,b+T.pt);g.gain.linearRampToValueAtTime(i===2?.035:.026,b+T.pt+1.2);g.gain.setTargetAtTime(.0001,b+T.fin+1.5,1);
   o.connect(lp);lp.connect(g);g.connect(mg);g.connect(rv);o.start(b);o.stop(fin2)});
  // bajo que crece
  const lb=ac.createBiquadFilter(),bg=ac.createGain();lb.type="lowpass";lb.frequency.setValueAtTime(160,b);lb.frequency.exponentialRampToValueAtTime(420,b+T.imp);
  bg.gain.setValueAtTime(.0001,b);bg.gain.exponentialRampToValueAtTime(.13,b+T.imp-.3);bg.gain.setValueAtTime(.13,b+T.imp);bg.gain.setTargetAtTime(.075,b+T.imp+.5,1.2);bg.gain.setValueAtTime(.075,b+T.col);bg.gain.linearRampToValueAtTime(.0001,b+T.pt);bg.gain.linearRampToValueAtTime(.09,b+T.pt+.3);bg.gain.setTargetAtTime(.0001,b+T.fin+1.5,1);
  [69.3,103.8].forEach(f=>{const o=ac.createOscillator();o.type="sawtooth";o.frequency.value=f;o.connect(lb);o.start(b);o.stop(fin2)});lb.connect(bg);bg.connect(mg);
  // subida y tics acelerados con glissando
  const rs=nz(b+T.ini,T.imp-T.ini),hp=ac.createBiquadFilter(),rg=ac.createGain();hp.type="highpass";hp.frequency.setValueAtTime(300,b+T.ini);hp.frequency.exponentialRampToValueAtTime(2800,b+T.imp);
  rg.gain.setValueAtTime(.0001,b+T.ini);rg.gain.exponentialRampToValueAtTime(.05,b+T.imp-.05);rg.gain.setValueAtTime(.0001,b+T.imp);rs.connect(hp);hp.connect(rg);rg.connect(mg);
  for(let k=1;k<=NT;k++){const p=Math.pow(k/NT,1/EXP),f=440+620*k/NT;tono("sine",f,b+T.ini+T.cuenta*p,.06,.055,mg,f*1.25)}
  // impacto en el total
  const ti=b+T.imp;boom(ti,.55);
  [277.2,329.63,415.3,554.37].forEach(f=>{const o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.value=f;g.gain.setValueAtTime(.0001,ti+.1);g.gain.linearRampToValueAtTime(.045,ti+1.4);g.gain.setTargetAtTime(.0001,b+T.cards,.6);o.connect(g);g.connect(mg);g.connect(rv);o.start(ti+.1);o.stop(b+T.cards+4)});
  // pulso de arpegio a 117 bpm cuando salen los delitos
  const e8=60/117/2,nts=[554.37,659.26,830.61,659.26];
  for(let t=b+T.cards,i=0;t<b+T.col;t+=e8,i++){tono("triangle",nts[i%4]*(i%16>11?1.5:1),t,.22,.05,rv);if(i%2===0)tono("sine",nts[i%4]*(i%16>11?1.5:1),t,.2,.04,mg)}
  T.b.forEach((tb,k)=>{barrido(b+tb,.5,350,2000,.06+k*.01);tono("sine",90,b+tb,.5,.18+k*.03,mg,48)});
  barrido(b+T.txt-.2,1.8,300,1200,.045);
  // colapso hacia el punto de luz y entrada del logo
  const cs=nz(b+T.col,T.pt-T.col),ch=ac.createBiquadFilter(),cg=ac.createGain();ch.type="highpass";ch.frequency.setValueAtTime(400,b+T.col);ch.frequency.exponentialRampToValueAtTime(2800,b+T.pt);
  cg.gain.setValueAtTime(.0001,b+T.col);cg.gain.exponentialRampToValueAtTime(.055,b+T.pt-.05);cg.gain.setValueAtTime(.0001,b+T.pt);cs.connect(ch);ch.connect(cg);cg.connect(mg);
  tono("sine",220,b+T.col,T.pt-T.col,.05,mg,1100);
  const tl=b+T.pt;boom(tl,.55);
  [554.37,659.26,830.61,987.77].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.value=f;g.gain.setValueAtTime(.0001,tl);g.gain.linearRampToValueAtTime(.05,tl+1.6+i*.2);g.gain.setTargetAtTime(.0001,b+T.fin+1,1);o.connect(g);g.connect(mg);g.connect(rv);o.start(tl);o.stop(fin2)});
  [1109,1319,1661,1319,1109].forEach((f,i)=>tono("sine",f,tl+1.4+i*.35,.9,.04,rv))}
 function apagarAudio(){if(!ac)return;try{mg.gain.setTargetAtTime(0,ac.currentTime,.12)}catch(e){}const a=ac;ac=null;setTimeout(()=>{try{a.close()}catch(e){}},700)}
 // ---- control ----
 function parar(){corre=false;cancelAnimationFrame(raf);tm.forEach(clearTimeout);tm=[];$("ixVideo").pause()}
 function reset(){el.classList.remove("fin","out","tl","video-playing");["ixCc","ixEnd"].forEach(i=>$(i).classList.remove("on"));$("ixH").classList.remove("on","off");$("ixFin").classList.remove("on","sub");$("ixPt").classList.remove("bloom");$("ixPt").style.opacity=0;$("ixWd").classList.remove("on");
  $("ixVideo").currentTime=0;cierreConError=false;
  cnt.classList.remove("baja");$("ixLn").classList.remove("off");cam.style.transition="";cam.style.transform="";num.textContent="0";$("ixLab").textContent=INTRO.desde;ys.forEach(y=>y.classList.remove("on","cur"));$("ixLi").style.width="0";
  dim=0;cards.forEach(c=>{c.born=-1;c.lvl=0;c.fuera=false;c.el.style.opacity=0;c.el.classList.remove("b1","b2");if(!c.nm)c.nac=undefined})}
 function mostrarErrorCierre(error){if(cierreConError)return;cierreConError=true;console.error("No se pudo reproducir el video de cierre de Indecol.",error);el.classList.remove("video-playing");$("ixFin").classList.add("on");$("ixEnd").classList.add("on")}
 $("ixVideo").addEventListener("ended",()=>$("ixEnd").classList.add("on"));
 $("ixVideo").addEventListener("error",()=>mostrarErrorCierre($("ixVideo").error));
 // en pantallas verticales el video horizontal deja el texto diminuto: se usa el cierre hecho en la página
 const vertical=()=>matchMedia("(max-aspect-ratio:3/4)").matches;
 // el video solo se descarga si se va a mostrar
 function precargarCierre(){const video=$("ixVideo");if(!vertical()&&video.preload!=="auto"){video.preload="auto";video.load()}}
 function reproducirCierre(){if(vertical()){$("ixFin").classList.add("on");en(T.fin-T.logo,()=>$("ixEnd").classList.add("on"));return}
  const video=$("ixVideo");video.currentTime=0;video.play().then(()=>{if(!el.classList.contains("out")&&!el.hidden)el.classList.add("video-playing")}).catch(error=>{if(!el.hidden&&!el.classList.contains("out"))mostrarErrorCierre(error)})}
 function start(){parar();apagarAudio();precargarCierre();
  if(el.hidden&&document.activeElement&&!el.contains(document.activeElement))focoAnterior=document.activeElement;
  silen=false;reset();resize();
  el.hidden=false;$("ixGate").hidden=true;document.documentElement.classList.add("nos");fin=false;
  initAudio();
  $("ixMute").hidden=!ac;$("ixMute").textContent="Sonido activado";
  t0=performance.now()+120;ult=t0;corre=true;if(ac)sonar();
  en(T.cards,()=>{cnt.classList.add("baja");el.classList.add("tl");$("ixLn").classList.add("off");$("ixCc").classList.add("on")});
  T.b.forEach((tb,k)=>en(tb,()=>ola(k)));
  en(T.txt,()=>$("ixH").classList.add("on"));
  en(T.col-.4,()=>{$("ixH").classList.remove("on");$("ixH").classList.add("off");$("ixCc").classList.remove("on")});
  en(T.pt,()=>{$("ixPt").classList.add("bloom");$("ixFl").classList.remove("go");void $("ixFl").offsetWidth;$("ixFl").classList.add("go")});
  en(T.logo,reproducirCierre);en(T.sub,()=>{if(!el.classList.contains("video-playing"))$("ixFin").classList.add("sub")});
  raf=requestAnimationFrame(loop);$("ixSkip").focus()}
 function cerrar(){parar();apagarAudio();el.classList.add("out");document.documentElement.classList.remove("nos");
  const activa=document.querySelector(".pg.active");mostrarAlBajar(activa,true);animarAnalisis(activa,true);
  const ocultar=()=>{if(el.classList.contains("out")){el.hidden=true;$("ixGate").hidden=false;if(focoAnterior?.isConnected)focoAnterior.focus();focoAnterior=null}};
  if(reduce)ocultar();else setTimeout(ocultar,850);
  try{sessionStorage.setItem("indecol_intro","1")}catch(e){}}
 $("ixCon").addEventListener("click",start);$("ixSkip").addEventListener("click",cerrar);$("ixGo").addEventListener("click",cerrar);$("ixRe").addEventListener("click",start);$("rpIntro").addEventListener("click",start);
 $("ixMute").addEventListener("click",()=>{silen=!silen;if(mg&&ac)mg.gain.setTargetAtTime(silen?0:VOLUMEN,ac.currentTime,.05);$("ixMute").textContent=silen?"Sonido apagado":"Sonido activado"});
 document.addEventListener("keydown",e=>{
  if(el.hidden)return;
  if(e.key==="Escape"){cerrar();return}
  if(e.key!=="Tab")return;
  const focusables=[...el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')]
   .filter(item=>!item.closest("[hidden]")&&getComputedStyle(item).visibility!=="hidden");
  const first=focusables[0],last=focusables.at(-1);
  if(!first)return;
  if(e.shiftKey&&(document.activeElement===first||!el.contains(document.activeElement))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(document.activeElement===last||!el.contains(document.activeElement))){e.preventDefault();first.focus()}
 });
 const h=location.hash.slice(1);let visto=null;try{visto=sessionStorage.getItem("indecol_intro")}catch(e){}
 if((!h||h==="inicio")&&!visto){focoAnterior=$("rpIntro");el.hidden=false;document.documentElement.classList.add("nos");resize();precargarCierre();$("ixCon").focus()}
})();

/* ==================== CHAT INDECOL - INICIO ==================== */
/* ------------------------------------------------------------------ *
 * Burbuja de chat: pregunta a los datos de Indecol.
 *
 * Llama a http://localhost:8000/preguntar. Si el backend no esta
 * corriendo, muestra un aviso amable en vez de romperse.
 * ------------------------------------------------------------------ */
(() => {
  // Se prueban las dos formas de llamar al backend: en Windows "localhost"
  // puede resolver a IPv6 mientras el servidor escucha en IPv4.
  const HOSTS = ["http://localhost:8000", "http://127.0.0.1:8000"];
  let hostActivo = HOSTS[0];
  const pedir = (ruta, opciones) => fetch(hostActivo + ruta, opciones);
  const preguntar = (ruta, opciones) => pedir(ruta, opciones).catch(async error => {
    const otro = HOSTS.find(h => h !== hostActivo);
    if (!otro) throw error;
    hostActivo = otro;
    return fetch(hostActivo + ruta, opciones);
  });

  const boton = document.getElementById("chatToggle");
  const panel = document.getElementById("chatPanel");
  // en el celular el botón se achica al bajar para no tapar gráficos y vuelve al subir o al llegar al final
  if (boton) {
    const celular = matchMedia("(max-width:560px)");
    let ultimaPosicion = scrollY;
    addEventListener("scroll", () => {
      const posicion = scrollY, alFinal = posicion + innerHeight >= document.documentElement.scrollHeight - 4;
      if (Math.abs(posicion - ultimaPosicion) < 6) return;
      boton.classList.toggle("is-mini", celular.matches && posicion > ultimaPosicion && posicion > 120 && !alFinal && !boton.classList.contains("is-open"));
      ultimaPosicion = posicion;
    }, { passive: true });
  }
  const log = document.getElementById("chatLog");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const enviar = document.getElementById("chatSend");
  const cerrar = document.getElementById("chatClose");
  const estado = document.getElementById("chatEstado");
  const micro = document.getElementById("chatMic");
  const botonVoz = document.getElementById("chatVoz");
  // Metodos de voz: se rellenan mas abajo. Se declaran aqui para poder
  // llamarlos desde abrir/ocultar sin problemas de orden.
  const Voz = {};
  if (!boton || !panel || !log || !form || !input || !enviar || !cerrar) return;

  const esc = valor => String(valor ?? "").replace(/[&<>"']/g, caracter => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[caracter]));

  let ocupado = false;
  let abierto = false;

  /* ---------------------------------------------------------------- */
  /* Pintado del log                                                  */
  /* ---------------------------------------------------------------- */
  const Pintar = {};

  Pintar.mensaje = (texto, clase = "is-bot", extra = "") => {
    const nodo = document.createElement("div");
    nodo.className = `chat-msg ${clase}`;
    nodo.innerHTML = `<div>${esc(texto)}</div>${extra}`;
    log.appendChild(nodo);
    log.scrollTop = log.scrollHeight;
    return nodo;
  };

  Pintar.detalle = (respuesta) => {
    const partes = [];
    if (respuesta.sql) {
      partes.push(`<div class="chat-meta"><b>Consulta</b><code>${esc(respuesta.sql)}</code></div>`);
    } else if (respuesta.origen === "conversacion") {
      partes.push(`<div class="chat-meta">Respuesta conversacional, sin consultar la base.</div>`);
    }
    if (respuesta.conceptos_okf && respuesta.conceptos_okf.length) {
      partes.push(`<div class="chat-meta"><b>Conceptos</b> ${esc(respuesta.conceptos_okf.join(", "))}</div>`);
    }
    if (respuesta.hash_manifiesto) {
      partes.push(`<div class="chat-meta"><b>Fuente</b> ${esc(String(respuesta.hash_manifiesto).slice(0, 16))}…</div>`);
    }
    return partes.join("");
  };

  Pintar.escribiendo = () => {
    const nodo = document.createElement("div");
    nodo.className = "chat-typing";
    nodo.innerHTML = "<i></i><i></i><i></i>";
    log.appendChild(nodo);
    log.scrollTop = log.scrollHeight;
    return nodo;
  };

  const quitarEscribiendo = nodo => { if (nodo && nodo.isConnected) nodo.remove(); };

  /* ---------------------------------------------------------------- */
  /* Estado del backend                                                */
  /* ---------------------------------------------------------------- */
  const marcarEstado = (texto, clase = "") => {
    estado.textContent = texto;
    estado.className = clase;
  };

  const revisarBackend = async () => {
    try {
      const respuesta = await preguntar("/salud", { cache: "no-store" });
      if (!respuesta.ok) throw new Error("respuesta " + respuesta.status);
      const datos = await respuesta.json();
      if (datos.modelo && datos.modelo.modo === "stub") {
        marcarEstado("Backend en línea (modo stub)", "is-ok");
      } else {
        marcarEstado("Backend en línea", "is-ok");
      }
      return true;
    } catch (error) {
      marcarEstado("El chat no está disponible ahora", "is-off");
      return false;
    }
  };

  /* ---------------------------------------------------------------- */
  /* Abrir y cerrar                                                    */
  /* ---------------------------------------------------------------- */
  const abrir = () => {
    abierto = true;
    panel.hidden = false;
    boton.classList.add("is-open");
    boton.setAttribute("aria-expanded", "true");
    boton.setAttribute("aria-label", "Cerrar el chat de datos");
    input.focus();
    if (!log.childElementCount) {
      Pintar.mensaje(
        "Hola. Puedo responder con los datos de SIEDCO 2020-2026: " +
        "¿cuántos hurtos a personas hubo en 2024?",
        "is-bot"
      );
    }
    revisarBackend();
  };

  const ocultar = () => {
    abierto = false;
    panel.hidden = true;
    boton.classList.remove("is-open");
    boton.setAttribute("aria-expanded", "false");
    boton.setAttribute("aria-label", "Abrir el chat de datos");
    Voz.silenciar();
    Voz.pararEscucha();
  };

  boton.addEventListener("click", () => (abierto ? ocultar() : abrir()));
  cerrar.addEventListener("click", ocultar);
  document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && abierto) ocultar();
  });

  /* ---------------------------------------------------------------- */
  /* Envio de la pregunta                                              */
  /* ---------------------------------------------------------------- */
  const enviarPregunta = async pregunta => {
    if (ocupado) return;
    ocupado = true;
    enviar.disabled = true;
    input.disabled = true;
    Pintar.mensaje(pregunta, "is-user");
    const espera = Pintar.escribiendo();

    try {
      const respuesta = await preguntar("/preguntar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pregunta })
      });
      quitarEscribiendo(espera);

      if (!respuesta.ok) {
        const cuerpo = await respuesta.json().catch(() => ({}));
        throw new Error(cuerpo.detail || `El backend respondió ${respuesta.status}.`);
      }
      const datos = await respuesta.json();
      Pintar.mensaje(datos.respuesta || "No obtuve respuesta.", "is-bot", Pintar.detalle(datos));
      Voz.leer(datos.respuesta);
      marcarEstado("Backend en línea", "is-ok");
    } catch (error) {
      quitarEscribiendo(espera);
      const mensaje = String(error && error.message ? error.message : error);
      const sinConexion = /Failed to fetch|NetworkError|load failed/i.test(mensaje);
      Pintar.mensaje(
        sinConexion
          ? "No pude conectarme con el chat. El backend no está corriendo: " +
            "arráncalo con «py -m uvicorn servidor:app» dentro de la carpeta chat. " +
            "Mientras tanto puedes explorar los datos en Análisis y Tu zona."
          : `No pude responder: ${mensaje}`,
        "is-error"
      );
      marcarEstado("El chat no está disponible ahora", "is-off");
    } finally {
      ocupado = false;
      enviar.disabled = false;
      input.disabled = false;
      input.focus();
    }
  };

  /* Manda una pregunta con el mismo camino que el formulario. */
  const enviarTexto = texto => {
    const pregunta = String(texto || "").trim();
    if (!pregunta) return;
    // Si el bot esta respondiendo, la pregunta queda en el campo en vez de
    // perderse: al final de una frase dictada no se puede volver a decir.
    if (ocupado) {
      input.value = pregunta;
      return;
    }
    input.value = "";
    enviarPregunta(pregunta);
  };

  form.addEventListener("submit", evento => {
    evento.preventDefault();
    enviarTexto(input.value);
  });

  /* ---------------------------------------------------------------- */
  /* Voz: microfono para preguntar y lectura de la respuesta           */
  /* ---------------------------------------------------------------- */
  /* Todo es del navegador (Web Speech API): no hay servicios externos
     ni claves. Si el navegador no reconoce voz (Firefox, por ejemplo),
     el boton del microfono se queda oculto y el chat sigue igual. */

  const tieneSintesis = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const claseReconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;

  let vozActiva = true;      // el bot responde en voz alta
  let colaVoz = [];          // frases pendientes de leer
  let leyendo = false;       // hay una locucion en curso
  let desbloqueada = false;  // ya se "despertó" la sintesis con un gesto

  /* --- Salida: leer la respuesta --- */
  /* La lista de voces se pide en el momento de hablar: algunos
     navegadores las cargan despues, y asi se obtienen ya completas. */
  const elegirVoz = () => {
    if (!tieneSintesis) return null;
    const voces = window.speechSynthesis.getVoices() || [];
    const Colombian = voces.find(v => /^es[-_]CO/i.test(v.lang || ""));
    if (Colombian) return Colombian;
    const regional = voces.find(v => /^es[-_][A-Za-z]+/i.test(v.lang || ""));
    if (regional) return regional;
    return voces.find(v => /^es/i.test(v.lang || "")) || null;
  };

  /* Solo el texto de la respuesta: fuera bloques de codigo, filas de
     tabla y el SQL, que se muestran aparte en el chat. */
  const textoParaLeer = texto => {
    let limpio = String(texto || "");
    limpio = limpio.replace(/```[\s\S]*?```/g, " ");
    limpio = limpio.replace(/^\s*\|.*$/gm, " ");
    limpio = limpio.replace(/\bselect\b[\s\S]*?\bfrom\b[\s\S]*?(;|$)/gi, " ");
    limpio = limpio.replace(/[*_`#>|]/g, " ");
    return limpio.replace(/\s+/g, " ").trim();
  };

  /* Divide en frases cortas: algunos navegadores cortan las locuciones
     largas y se pierde el final. Se corta igual que lo hace el resto del
     sitio (dividirFrases): un punto solo corta si le sigue un espacio y
     empieza una frase, de modo que el punto de los miles ("120.000")
     no parte el numero. */
  const dividirEnFrases = texto => {
    const partes = [];
    let acumulado = "";
    const trozos = String(texto)
      .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿0-9])/)
      .filter(trozo => trozo.trim());
    for (const trozo of trozos) {
      if ((acumulado + " " + trozo).trim().length > 220 && acumulado.trim()) {
        partes.push(acumulado.trim());
        acumulado = trozo;
      } else {
        acumulado = acumulado ? acumulado + " " + trozo : trozo;
      }
    }
    if (acumulado.trim()) partes.push(acumulado.trim());
    return partes;
  };

  const hablarSiguiente = () => {
    if (!leyendo || !colaVoz.length) return;
    const frase = colaVoz.shift();
    const locucion = new SpeechSynthesisUtterance(frase);
    locucion.lang = "es-CO";
    const voz = elegirVoz();
    if (voz) locucion.voice = voz;
    locucion.rate = 1;
    locucion.pitch = 1;
    locucion.onend = () => hablarSiguiente();
    locucion.onerror = () => hablarSiguiente();
    try {
      window.speechSynthesis.speak(locucion);
    } catch (error) {
      leyendo = false;
    }
  };

  Voz.leer = texto => {
    if (!tieneSintesis || !vozActiva) return;
    const limpio = textoParaLeer(texto);
    if (!limpio) return;
    colaVoz = dividirEnFrases(limpio);
    if (!colaVoz.length) return;
    leyendo = true;
    hablarSiguiente();
  };

  Voz.silenciar = () => {
    colaVoz = [];
    leyendo = false;
    if (!tieneSintesis) return;
    try {
      window.speechSynthesis.cancel();
    } catch (error) {
      /* sin sintesis no hay nada que callar */
    }
  };

  /* En algunos navegadores la sintesis no arranca hasta que el usuario
     hace un gesto: se despierta con un clic. */
  const despertarVoz = () => {
    if (!tieneSintesis || desbloqueada) return;
    desbloqueada = true;
    try {
      window.speechSynthesis.cancel();
      const muda = new SpeechSynthesisUtterance("");
      muda.volume = 0;
      window.speechSynthesis.speak(muda);
    } catch (error) {
      /* da igual: la sintesis ya respondera al primer clic */
    }
  };

  /* --- Boton de voz: silenciar o activar la lectura --- */
  if (botonVoz && tieneSintesis) {
    botonVoz.hidden = false;
    const pintarVoz = () => {
      botonVoz.classList.toggle("is-silenciada", !vozActiva);
      botonVoz.setAttribute("aria-pressed", vozActiva ? "true" : "false");
      botonVoz.setAttribute("aria-label", vozActiva ? "Silenciar la voz" : "Activar la voz");
      botonVoz.title = vozActiva ? "Silenciar la voz" : "Activar la voz";
    };
    pintarVoz();
    botonVoz.addEventListener("click", () => {
      vozActiva = !vozActiva;
      pintarVoz();
      if (!vozActiva) Voz.silenciar();
      else despertarVoz();
    });
  }

  /* --- Entrada: microfono --- */
  let reconocimiento = null;
  if (micro && claseReconocimiento) {
    micro.hidden = false;
    reconocimiento = new claseReconocimiento();
    reconocimiento.lang = "es-CO";
    reconocimiento.continuous = false;
    reconocimiento.interimResults = true;
    reconocimiento.maxAlternatives = 1;

    const marcarEscuchando = activo => {
      micro.classList.toggle("is-escuchando", activo);
      micro.setAttribute("aria-label", activo ? "Dejar de escuchar" : "Preguntar con la voz");
      micro.title = activo ? "Dejar de escuchar" : "Preguntar con la voz";
    };

    reconocimiento.onresult = evento => {
      let final = "";
      let parcial = "";
      for (let i = evento.resultIndex; i < evento.results.length; i++) {
        const resultado = evento.results[i];
        if (resultado.isFinal) final += resultado[0].transcript;
        else parcial += resultado[0].transcript;
      }
      if (parcial) input.value = parcial;
      if (final) {
        marcarEscuchando(false);
        enviarTexto(final);
      }
    };

    reconocimiento.onerror = evento => {
      marcarEscuchando(false);
      const errores = {
        "not-allowed": "No me diste permiso para usar el microfono.",
        "service-not-allowed": "El navegador no permite usar el microfono aqui.",
        "audio-capture": "No encontre ningun microfono conectado.",
        "no-speech": "No escuche nada. Intentalo otra vez."
      };
      const mensaje = errores[evento.error] || "No pude escuchar tu voz.";
      Pintar.mensaje(mensaje, "is-error");
    };

    reconocimiento.onend = () => marcarEscuchando(false);

    micro.addEventListener("click", () => {
      despertarVoz();
      try {
        if (micro.classList.contains("is-escuchando")) {
          reconocimiento.stop();
          return;
        }
        input.value = "";
        reconocimiento.start();
        marcarEscuchando(true);
      } catch (error) {
        marcarEscuchando(false);
      }
    });
  }

  Voz.pararEscucha = () => {
    if (!reconocimiento) return;
    try {
      reconocimiento.abort();
    } catch (error) {
      /* ya estaba parado */
    }
    if (micro) micro.classList.remove("is-escuchando");
  };

  /* Al abrir por primera vez, avisar si el backend no responde. */
  revisarBackend();
})();
/* ==================== CHAT INDECOL - FIN ====================== */
