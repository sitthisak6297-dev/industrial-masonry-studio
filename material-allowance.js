const schedules = await fetch('./material-allowance.json').then(response => response.json());
function display(design) {
 const rows = schedules[design].map(([name, unit, plan, total]) =>
   `<tr><td>${name}</td><td>${plan ?? 'TBC'}</td><td>${plan === null ? '20% rounded up' : total - plan}</td><td>${total ?? 'TBC'} ${unit === 'TBC' ? '' : unit}</td></tr>`).join('');
 document.getElementById('materialAllowance').innerHTML = `<details><summary>Material Tracking · Design ${design}</summary><table><thead><tr><th>Material</th><th>Planned</th><th>Reserve</th><th>Proposed</th></tr></thead><tbody>${rows}</tbody></table><a href="./materials-${design}.csv" download>Export material schedule (CSV)</a></details>`;
}
const current = document.getElementById('designChoice');
display(current.value);
window.addEventListener('design-change', event => display(event.detail));
