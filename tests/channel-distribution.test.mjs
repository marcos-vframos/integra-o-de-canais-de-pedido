import test from 'node:test'
import assert from 'node:assert/strict'
import {channelDistribution} from '../src/lib/channelDistribution.ts'
test('pizza counts each hourly channel order once and ignores financial values',()=>{
 const r=channelDistribution([{counter:3,online:1,revenue:100},{counter:6,online:2,revenue:300}]);assert.equal(r.total,12);assert.deepEqual(r.channels.map(c=>[c.value,c.share]),[[9,.75],[3,.25]])
})
test('empty and single-channel shifts do not invent slices or divide by zero',()=>{
 assert.deepEqual(channelDistribution([]).channels.map(c=>c.share),[0,0]);assert.deepEqual(channelDistribution([{counter:0,online:4}]).channels.map(c=>c.share),[0,1])
})
