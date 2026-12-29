import { readFileSync } from 'node:fs';
const { samples } = JSON.parse(readFileSync(process.argv[2]));
console.log('stack,route,viewport,run,fcp_ms,lcp_ms,lcp_element,cls,blocking_ms,max_task_ms,requests,body_B,script_B,css_B,rsc_B,night_start_ms,night_end_ms,ttfb_ms,load_ms,cutoff_ms,errors');
for (const s of samples) {
  const night = s.resources.find(r => r.path.endsWith('/night.webp'));
  console.log([s.stack, s.name, s.mobile ? '390' : '1440', s.run, s.fcp, s.lcp, s.element,
    s.cls, s.blocking, s.longest, s.requests, s.bytes, s.script, s.styles, s.rsc, night?.start, night?.end,
    s.ttfb, s.loaded, s.cutoff, s.errors.length].join(','));
}
