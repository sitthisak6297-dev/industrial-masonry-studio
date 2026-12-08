const byId = id => document.getElementById(id);
const selected = () => byId('sheetSelect').value;
let design='A';
const sheetURL = () => (design==='A'?'./drawings.html':'./drawings-wpc.html')+'?sheet='+encodeURIComponent(selected());
window.addEventListener('design-change',e=>{
 design=e.detail;
 const select=byId('sheetSelect');
 select.replaceChildren(...[1,2,3,4].map(i=>new Option(design+'-0'+i)));
 byId('downloadPdf').href=design==='A'?'./engineering-approval-drawings.pdf':'./wpc-design-study.pdf';
 if(byId('drawingDialog').open)byId('sheetPreview').src=sheetURL();
});
byId('previewDrawing').onclick = () => {
 byId('sheetPreview').src = sheetURL();
 byId('drawingDialog').showModal();
};
byId('closeDrawing').onclick = () => byId('drawingDialog').close();
byId('printDrawing').onclick = () => window.open(sheetURL() + '&print=1', '_blank', 'noopener');

