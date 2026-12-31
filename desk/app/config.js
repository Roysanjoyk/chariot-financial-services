/* Public settings that tell this page which Google project holds the desk's records. These are not secrets: every
   visitor's browser needs them. What protects the records is the access rules inside that project, not this file. */
window.DESK_CONFIG = {
  google: {
    apiKey: "AIzaSyAwAV-uepp69CpfgGt97OSgKuPfiDzxuiQ",
    authDomain: "chariot-practice-desk.firebaseapp.com",
    projectId: "chariot-practice-desk",
    appId: "1:689976599969:web:2b38a814d963b0492b17e0"
  },
  outlook: {
    clientId: "fbee01e8-4aac-40e4-96d6-365809a36a38",
    tenant: "7db14e1b-00ff-4055-a553-d6a80e0f000e"
  },
  /* The SharePoint library client documents are filed in. Only someone with a Chariot Microsoft account can open it. */
  files: {
    drive: "b!ujiLpXeBHUiX_WiJLAAJFPh8U8MmlydIokynH3RDOAhAbPypKBXsTrAJG71UaWWF"
  },
  /* Emails that say something has arrived. They never say who or what. Without a key no email is sent, and the desk shows the count. */
  alerts: { key: "" }
};
window.ALERT = subject => { const k = window.DESK_CONFIG.alerts.key; return !k ? Promise.resolve() : fetch('https://api.web3forms.com/submit', {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify({access_key:k, subject, from_name:'Chariot practice desk', message:'Open the practice desk to see the details: https://chariotfinancialservices.com/desk/'})}).catch(() => {}); };
