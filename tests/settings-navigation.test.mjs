import test from 'node:test'
import assert from 'node:assert/strict'
import {settingsSwipe} from '../src/lib/settingsNavigation.ts'
test('edge swipe opens drawer; left swipe closes it; vertical scrolling and short or central swipes do not open',()=>{
 assert.equal(settingsSwipe({x:8,y:80},{x:100,y:90},false),'open')
 assert.equal(settingsSwipe({x:200,y:80},{x:90,y:85},true),'close')
 assert.equal(settingsSwipe({x:8,y:80},{x:30,y:85},false),null)
 assert.equal(settingsSwipe({x:8,y:80},{x:90,y:200},false),null)
 assert.equal(settingsSwipe({x:90,y:80},{x:200,y:85},false),null)
 assert.equal(settingsSwipe({x:8,y:80},{x:100,y:85},true),null)
})
