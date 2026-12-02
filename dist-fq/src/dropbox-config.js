// Edición independiente: no usa la aplicación OAuth ni el fichero de Clásicas.
export const DROPBOX_CLIENT_ID='';
export const DROPBOX_ORIGIN='';
export const DROPBOX_TEST_ORIGIN='';
export const DROPBOX_TEST_PATH='/appnotas-fq-pruebas.json';
export const DROPBOX_PRODUCTION_PATH='/appnotas-fq-cifrado.json';
export const DROPBOX_PRODUCTION_ENABLED=false;
export const dropboxConfigured=()=>false;
export const isDropboxTest=()=>false;
export const dropboxFilePath=()=>DROPBOX_PRODUCTION_PATH;
export const validDropboxRedirect=()=>false;
