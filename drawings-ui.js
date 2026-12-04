const byId = id => document.getElementById(id);
const selected = () => byId('sheetSelect').value;
const sheetURL = () => './drawings.html?sheet=' + encodeURIComponent(selected());
byId('previewDrawing').onclick = () => {
 byId('sheetPreview').src = sheetURL();
 byId('drawingDialog').showModal();
};
byId('closeDrawing').onclick = () => byId('drawingDialog').close();
byId('printDrawing').onclick = () => window.open(sheetURL() + '&print=1', '_blank', 'noopener');
