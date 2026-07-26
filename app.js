'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // Haupt-Navigation zwischen den Tools
  const navBtns = document.querySelectorAll('.nav-item');
  const panels = document.querySelectorAll('.tool-panel');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tool;
      navBtns.forEach(b => b.classList.toggle('active', b === btn));
      panels.forEach(p => p.classList.toggle('active', p.id === `tool-${target}`));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Unter-Tabs im Transformator-Tool
  const subBtns = document.querySelectorAll('.subtab-item');
  const subPanels = document.querySelectorAll('.subtab-panel');

  subBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.subtool;
      subBtns.forEach(b => b.classList.toggle('active', b === btn));
      subPanels.forEach(p => p.classList.toggle('active', p.id === `subtool-${target}`));
    });
  });

  // Mobile: Sidebar-Toggle
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.querySelector('.sidebar');
  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => sidebar.classList.toggle('open'));
    navBtns.forEach(btn => btn.addEventListener('click', () => sidebar.classList.remove('open')));
  }

  initPdfTool();
  initImagesTool();
  initConvertTool();
  initZipTool();
});
