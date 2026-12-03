function main() {
  const grid = document.getElementById("checkgrid");
  /** @type {HTMLTemplateElement} */
  const template = document.getElementById("cell");
  for (let i = 0; i < 1000; i++) {
    const instance = document.importNode(template.content, true)
    grid.appendChild(instance);
  }
}
addEventListener("load", main)
