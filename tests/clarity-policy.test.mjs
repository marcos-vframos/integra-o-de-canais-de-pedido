import {test} from 'node:test'
import assert from 'node:assert/strict'
import {publicClarityPage,validClarityStatus} from '../src/lib/clarityPolicy.ts'
test('Clarity is limited to clean public paths and never administrative builds or customer links',()=>{
 for(const path of ['/','/loja'])assert.equal(publicClarityPage('production',path,'',''),true)
 for(const path of ['/gestao','/config','/painel-de-controle','/login','/reset-password','/pedir','/cliente'])assert.equal(publicClarityPage('production',path,'',''),false)
 assert.equal(publicClarityPage('gestao','/','',''),false)
 assert.equal(publicClarityPage('production','/','?phone=private',''),false)
 assert.equal(publicClarityPage('production','/','','#access_token=private'),false)
})
test('Clarity configuration accepts only booleans and an inert project ID',()=>{
 assert.equal(validClarityStatus({enabled:true,projectId:'zjor4kqw2z'}),true)
 for(const value of [null,{}, {enabled:'true',projectId:'zjor4kqw2z'},{enabled:true,projectId:'https://evil.example'},{enabled:true,projectId:'<script>'}])assert.equal(validClarityStatus(value),false)
})
