import{c as r,d as c,a as d,w as m,n as u,i as a,u as n,j as h,o as t}from"./index-MXr-PD0x.js";/**
 * @license lucide-vue-next v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const b=r("CheckIcon",[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]]);/**
 * @license lucide-vue-next v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=r("MinusIcon",[["path",{d:"M5 12h14",key:"1ays0h"}]]),k=["aria-checked","aria-label"],y=c({__name:"CheckBox",props:{modelValue:{type:Boolean},indeterminate:{type:Boolean},label:{}},emits:["update:modelValue"],setup(s,{emit:i}){const e=s,l=i;return(f,o)=>(t(),d("button",{type:"button",role:"checkbox","aria-checked":e.indeterminate?"mixed":e.modelValue,"aria-label":e.label??"选择",class:u(["flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200",e.modelValue||e.indeterminate?"border-brand-600 bg-brand-600 text-white":"border-slate-300 bg-white hover:border-brand-500"]),onClick:o[0]||(o[0]=m(w=>l("update:modelValue",!e.modelValue),["stop"]))},[e.indeterminate&&!e.modelValue?(t(),a(n(p),{key:0,class:"h-3 w-3","stroke-width":3})):e.modelValue?(t(),a(n(b),{key:1,class:"h-3 w-3","stroke-width":3})):h("",!0)],10,k))}});export{b as C,y as _};
