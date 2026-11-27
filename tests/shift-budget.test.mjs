import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyShiftBudget,validateShiftBudget,shiftBudgetTotals,budgetResult,parseBudgetMoney} from '../src/lib/shiftBudget.ts'
test('five optional supply slots and missing staff are preserved rather than silently filled with zero',()=>{
 const data=emptyShiftBudget();assert.equal(data.supplies.length,5)
 assert.equal(validateShiftBudget(data).supplies[4].amount,null)
 assert.deepEqual(shiftBudgetTotals(data),{total:0,complete:false,expectedProfit:null,revenueGoal:null})
 data.roles={chapeiro:0,atendente:0,motoboy:0,cozinha:0};assert.equal(shiftBudgetTotals(data).complete,true)
})
test('all labor and supply costs feed the revenue target and budget result without double-counting historical costs',()=>{
 const data=emptyShiftBudget();data.roles={chapeiro:100,atendente:80,motoboy:60,cozinha:70};data.supplies[0]={name:'Pão',amount:100};data.supplies[1]={name:'Carne',amount:100};data.expectedProfit=200
 assert.deepEqual(shiftBudgetTotals(data),{total:510,complete:true,expectedProfit:200,revenueGoal:710})
 assert.equal(budgetResult(672,data),162);assert.equal(budgetResult(710,data),200);assert.equal(budgetResult(400,data),-110)
 const blank=JSON.parse(JSON.stringify(data));blank.supplies[3].name='Queijo';assert.equal(shiftBudgetTotals(blank).complete,false)
})
test('Brazilian decimals round-trip and cent sums do not accumulate floating point drift',()=>{
 assert.equal(parseBudgetMoney('120,50'),120.5);assert.equal(parseBudgetMoney('120.50'),120.5);assert.equal(parseBudgetMoney('0'),0);assert.equal(parseBudgetMoney(''),null)
 const data=emptyShiftBudget();data.roles.chapeiro=.1;data.roles.atendente=.2;data.expectedProfit=.1;assert.equal(shiftBudgetTotals(data).total,.3);assert.equal(shiftBudgetTotals(data).revenueGoal,.4)
 for(const s of ['-1','1.005','NaN','1.000,00','1e3','1000000001'])assert.throws(()=>parseBudgetMoney(s))
})
test('invalid direct payloads, negatives and fractional cents are rejected',()=>{
 const data=emptyShiftBudget()
 for(const value of [-1,NaN,Infinity,1.001,'10',undefined])assert.throws(()=>validateShiftBudget({...data,expectedProfit:value}))
 assert.throws(()=>validateShiftBudget({...data,supplies:[]}));assert.throws(()=>validateShiftBudget({...data,supplies:Array.from({length:21},()=>({name:'',amount:null}))}))
 assert.equal(validateShiftBudget({...data,supplies:[{name:'  Pão  ',amount:10},...data.supplies.slice(1)]}).supplies[0].name,'Pão')
})
