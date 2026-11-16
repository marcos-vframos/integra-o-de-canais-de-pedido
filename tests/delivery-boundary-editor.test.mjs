import {test} from 'node:test'
import assert from 'node:assert/strict'
import {deliveryBoundaries,boundaryDescription,movedBoundaryPoint,openBoundary,boundaryStyle,confirmCircuitSave,neighborhoodInSelectedArea} from '../src/lib/deliveryBoundaryEditor.ts'
import {validateDeliveryCircuit} from '../src/lib/deliveryAreas.ts'
import {selectFeeReference} from '../supabase/functions/_shared/deliveryQuote.ts'
const ring=[[-22.93,-45.48],[-22.92,-45.48],[-22.92,-45.47],[-22.93,-45.47]]
const row={id:'vila',name:'Vila Suíça',fee:8,lat:-22.925,lng:-45.475,description:JSON.stringify({zoneType:'urban',fixedFee:true,note:'Preservar'})}
test('GPS matches only the exact normalized neighborhood, never a nearby invented boundary',()=>{
 const catalog=[{name:'VILA SUICA',fee:null,lat:0,lng:0,polygon:ring},{name:'Outro bairro',fee:null,lat:1,lng:1,polygon:ring}]
 const areas=deliveryBoundaries([row],catalog)
 assert.deepEqual(areas[0].rowIds,['vila']);assert.deepEqual(areas[1].rowIds,[])
 assert.equal(deliveryBoundaries([{...row,name:'Local sem limite'}],catalog).some(a=>a.rowIds.includes(row.id)),false)
})
test('manager boundary overrides imported outline; a shared area is selected once',()=>{
 const meta=JSON.stringify({zonePolygon:ring,zoneId:'group',zoneName:'Área central'})
 const areas=deliveryBoundaries([{...row,description:meta},{...row,id:'other',name:'Outro',description:meta}],[{...row,polygon:ring}])
 assert.equal(areas.length,1);assert.deepEqual(areas[0].rowIds,['vila','other'])
})
test('delete area removes polygon pricing priority while retaining the neighborhood and fee',()=>{
 const original={...row,description:JSON.stringify({polygon:ring,zonePolygon:ring,zoneId:'old',zoneName:'Old',zoneType:'urban',fixedFee:true,note:'Preservar'})}
 const next={...original,description:boundaryDescription(original,null)},meta=JSON.parse(next.description)
 assert.equal(next.fee,8);assert.equal(next.id,row.id);assert.equal(meta.note,'Preservar');assert.equal(meta.zoneType,'urban')
 assert.equal(meta.polygon,undefined);assert.equal(meta.zonePolygon,undefined);assert.equal(meta.zoneId,undefined)
 assert.equal(deliveryBoundaries([next],[{...row,polygon:ring}]).length,0,'Deleted outline cannot reappear from the imported catalog')
 const closer={...row,id:'near',name:'Outro',fee:10,lat:-22.922,lng:-45.477}
 assert.equal(selectFeeReference([next,closer],{lat:closer.lat,lng:closer.lng}).id,'near')
})
test('deleting unmatched imported areas persists by stable hidden key',()=>{
 const catalog=[{...row,polygon:ring}],area=deliveryBoundaries([],catalog)[0]
 assert.equal(deliveryBoundaries([],catalog,[area.key]).length,0)
})
test('reposition any vertex immutably and validate the final circuit before saving',()=>{
 const moved=movedBoundaryPoint(ring,1,[-22.919,-45.481])
 assert.deepEqual(ring[1],[-22.92,-45.48]);assert.deepEqual(moved[1],[-22.919,-45.481]);assert.equal(validateDeliveryCircuit(moved),null)
 assert.throws(()=>movedBoundaryPoint(ring,9,[0,0]));assert.throws(()=>movedBoundaryPoint(ring,1,[91,0]))
 const closed=[...ring,ring[0]];assert.deepEqual(openBoundary(closed),ring)
 const edited={...row,description:boundaryDescription(row,moved)}
 assert.deepEqual(deliveryBoundaries([edited],[])[0].points,moved)
})
test('blue total reference remains visible with multiple green point-drawn areas inside',()=>{
 const catalog=[{...row,polygon:ring}]
 const areas=deliveryBoundaries([{...row,description:JSON.stringify({polygon:ring,circuit:true})},{...row,id:'inner2',name:'Subárea 2',description:JSON.stringify({polygon:ring,circuit:true})}],catalog)
 assert.equal(areas.filter(a=>a.role==='circuit').length,2)
 assert.equal(areas.filter(a=>a.role==='reference').length,1)
 assert.deepEqual(areas.find(a=>a.role==='reference').rowIds,[],'Editing/deleting total reference cannot mutate an internal circuit with the same name')
})

test('selected total reference stays underneath saved green subdivisions',()=>{
 const reference=boundaryStyle({role:'reference'},true),circuit=boundaryStyle({role:'circuit'},false),selected=boundaryStyle({role:'circuit'},true)
 assert.equal(reference.color,'#3b82f6');assert.equal(reference.pane,'deliveryReference')
 assert.equal(circuit.color,'#16a34a');assert.equal(circuit.pane,'deliverySaved');assert.equal(selected.color,circuit.color)
 assert.ok(circuit.fillOpacity>reference.fillOpacity)
})

test('saved area confirmation accepts Postgres numeric strings and JSONB text wrappers',()=>{
 const draft={name:'Circuito teste',fee:4,points:ring}
 const wire={id:'saved',name:draft.name,fee:'4.00',lat:'-22.925',lng:'-45.475',description:JSON.stringify(JSON.stringify({polygon:ring,circuit:true}))}
 const result=confirmCircuitSave([wire],draft)
 assert.equal(result.fee,4);assert.equal(result.lat,-22.925);assert.equal(deliveryBoundaries([result],[])[0].role,'circuit')
 assert.equal(confirmCircuitSave([{...wire,description:{polygon:ring,circuit:true}}],draft).fee,4)
 assert.throws(()=>confirmCircuitSave([{...wire,fee:'5.00'}],draft),/não confirmou/)
 assert.throws(()=>confirmCircuitSave([{...wire,description:JSON.stringify({polygon:ring.slice(0,3)})}],draft),/não confirmou/)
 assert.throws(()=>confirmCircuitSave([],draft),/não confirmou/)
})

test('selected-area filter covers contained and crossing neighborhoods and reference points',()=>{
 const area=[[0,0],[0,4],[4,4],[4,0]],base={id:'x',name:'Bairro',fee:null,lat:20,lng:20}
 assert.equal(neighborhoodInSelectedArea({...base,description:JSON.stringify({polygon:[[1,1],[1,2],[2,2],[2,1]]})},[],area),true)
 assert.equal(neighborhoodInSelectedArea({...base,description:JSON.stringify({polygon:[[3,3],[3,5],[5,5],[5,3]]})},[],area),true)
 assert.equal(neighborhoodInSelectedArea({...base,description:JSON.stringify({polygon:[[5,5],[5,6],[6,6],[6,5]]})},[],area),false)
 assert.equal(neighborhoodInSelectedArea({...base,lat:1,lng:1},[],area),true)
 assert.equal(neighborhoodInSelectedArea({...base,lat:0,lng:1},[],area),true)
 assert.equal(neighborhoodInSelectedArea(base,[],area),false)
 assert.equal(neighborhoodInSelectedArea(base,[{...base,polygon:[[1,1],[1,2],[2,2],[2,1]]}],area),true)
 assert.equal(neighborhoodInSelectedArea(base,[],[]),false)
})
