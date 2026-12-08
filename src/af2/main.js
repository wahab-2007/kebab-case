const views = {
  home:()=>import('./home.js'),learn:()=>import('./learn.js'),practice:()=>import('./practice.js'),
  lab:()=>import('./lab.js'),exam:()=>import('./exam.js'),reference:()=>import('./reference.js'),
};

export function af2Context(ctx, page, parts) {
  return {
    ...ctx, page, parts,
    store:{get data() { return ctx.store.data.af2; }, save:ctx.persist},
    save:()=>ctx.save({study:true}),
    go:route=>ctx.go(route==='home'?'af2':'af2/'+route),
  };
}

export async function show(ctx) {
  const [requested,...parts]=ctx.parts;
  const page=Object.hasOwn(views,requested)?requested:'home';
  const module=await views[page]();
  if (ctx.current()) return module.show(af2Context(ctx,page,parts));
}
