/**
 * @typedef {[string,string,string,string,string,string,string,string,number]} Transaction
 * ID, timestamp, sender, receiver, decimal amount, channel, city, age, score.
 * @typedef {{label:string,code:string,points:number,facts:Array<string|number>}} Reason
 * @typedef {{score:number,rules:number,ml:number,raw:number,level:string,reasons:Reason[]}} Assessment
 * @typedef {{name:string,records:Transaction[],analysis:Record<string,Assessment>,
 * accountRisks:Record<string,number>,values:[number,number,string],ruleWeight:number}} Batch
 */

function riskBand(score) {
  return score == null ? 'unknown' : score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low'
}
const riskLabels = {unknown:'—',low:'Низкий',medium:'Средний',high:'Высокий'}

export {riskBand, riskLabels}
