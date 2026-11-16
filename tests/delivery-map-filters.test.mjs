import test from 'node:test'
import assert from 'node:assert/strict'
import {toggleMapFilter,matchesMapFilters,DELIVERY_MAP_PANES} from '../src/lib/deliveryMapFilters.ts'
test('specific options combine and all is exclusive',()=>{
 let values=toggleMapFilter(['all'],'urban')
 values=toggleMapFilter(values,'rural')
 assert.deepEqual(values,['urban','rural'])
 assert.deepEqual(toggleMapFilter(values,'urban'),['rural'])
 assert.deepEqual(toggleMapFilter(values,'all'),['all'])
 assert.deepEqual(toggleMapFilter(['all'],'all'),[])
})
test('selected point and selected area combine with zones as a union',()=>{
 const filters=['selected-area','selected-point','rural']
 assert.equal(matchesMapFilters(filters,{zone:'urban',inSelectedArea:true,selectedPoint:false}),true)
 assert.equal(matchesMapFilters(filters,{zone:'urban',inSelectedArea:false,selectedPoint:true}),true)
 assert.equal(matchesMapFilters(filters,{zone:'rural',inSelectedArea:false,selectedPoint:false}),true)
 assert.equal(matchesMapFilters(filters,{zone:'urban',inSelectedArea:false,selectedPoint:false}),false)
 assert.equal(matchesMapFilters([],{zone:'urban',inSelectedArea:true,selectedPoint:true}),false)
 assert.equal(matchesMapFilters(['all'],{zone:'urban',inSelectedArea:false,selectedPoint:false}),true)
})
test('registered points remain clickable above reference, saved and draft polygons',()=>{
 for(const pane of ['deliveryReference','deliverySaved','deliveryDraft'])assert.ok(DELIVERY_MAP_PANES.deliveryPoints>DELIVERY_MAP_PANES[pane])
})
