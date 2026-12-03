import { partners } from './partners.js'

function main() {
  const grid = document.getElementById("checkgrid");
  /** @type {HTMLTemplateElement} */
  const template = document.getElementById("cell");

  for (let i = 0; i < 1000; i++) {
    const instance = document.importNode(template.content, true);
    const label = instance.querySelector('label');
    const random = Math.round(Math.random() * (partners.length - 1));
    label.childNodes[2].nodeValue = partners[random];
    grid.appendChild(instance);
  }
}

addEventListener("load", main)
