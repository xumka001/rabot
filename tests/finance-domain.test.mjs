import test from 'node:test';
import assert from 'node:assert/strict';
import {splitReward,validRewardTerm,canTransition,premiumActive} from '../finance-domain.mjs';
test('example 500 PLN',()=>assert.deepEqual(splitReward(50000),{grossGrosz:50000,feeGrosz:5000,recruiterGrosz:45000,currency:'PLN'}));
test('half-up rounding and conservation',()=>assert.deepEqual(splitReward(105),{grossGrosz:105,feeGrosz:11,recruiterGrosz:94,currency:'PLN'}));
test('reject invalid amounts',()=>{for(const n of [0,-5,100.5,NaN,10000001])assert.throws(()=>splitReward(n))});
test('only agreed terms',()=>{assert.equal(validRewardTerm(14)&&validRewardTerm(21)&&validRewardTerm(30),true);assert.equal(validRewardTerm(15),false)});
test('cannot skip provider funding or eligibility',()=>{assert.equal(canTransition('funding_pending','transferred'),false);assert.equal(canTransition('eligible','transfer_pending'),true)});
test('paid status with valid expiry only',()=>{const now=Date.parse('2026-12-24T00:00:00Z');assert.equal(premiumActive({status:'active',active_until:'2026-12-25T00:00:00Z'},now),true);assert.equal(premiumActive({status:'active',active_until:'2026-12-23T00:00:00Z'},now),false);assert.equal(premiumActive({status:'past_due',active_until:'2026-12-25T00:00:00Z'},now),false)});
