// @a2ui/react declara zod 3 como dependencia y también como peer. Sin esto pnpm le entrega el zod 4
// del sitio y sus tipos dejan de calzar con los de @a2ui/web_core, que sí usa zod 3.
function readPackage(pkg) {
  if (pkg.name === "@a2ui/react") delete pkg.peerDependencies?.zod;
  return pkg;
}

module.exports = { hooks: { readPackage } };
