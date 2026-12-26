/**
 * flawKinds.js
 * What kind of system a flaw is in, from the product its title names. The first match wins, so the more specific kinds come first.
 */
const KINDS = [
    ['browsers', /\bChrom(?:e|ium)\b(?!OS)|\bMicrosoft Edge\b|\bFirefox\b|\bMozilla\b|\bWebKit\b|\bSafari\b/i],
    ['industrial', /\bSiemens\b|\bSICAM\b|^SSA-\d|\bKeyence\b|\bRTI Connext\b|\bCGM\b|\bFreeRTOS\b|\bSchneider\b|\bRockwell\b|\bModicon\b|\bPLC\b|\bSCADA\b|\bICS\b|\bCente\b|\bqcadoo\b|\bVerkada\b|\bPhilips Hue\b|\bcameras?\b|\bMedtronic\b/i],
    ['network', /\bCisco\b|\bForti\w+|\bPalo Alto\b|\bPAN-OS\b|\bF5\b|\bBIG-IP\b|\bSonicWall\b|\bCitrix\b|\bNetScaler\b|\bJuniper\b|\bZyxel\b|\bBarracuda\b|\bCheck Point\b|\bIvanti\b|\bD-Link\b|\bTP-Link\b|\bTOTOLINK\b|\bTenda\b|\bNetgear\b|\bMikroTik\b|\broute(?:rs?|ra)\b|\bUnbound\b|\bfirewalls?\b|\bOpenWrt\b|\bRuckus\b|\bMitel\b|\bwireless LAN\b|\bVPN\b|\bNokia\b|\bDNS(?:SEC)?\b(?! Rebinding)|\bTrellix HX\b|\bWi-?Fi (?:AP|routers?|access points?)\b|\bSnort\b|\bAruba\b|\bWatchGuard\b|\bSophos\b/i],
    ['web', /\bWordPress\b|\bJoomla\b|\bDrupal\b|SA-CONTRIB|\bPHP\w*|\bMovable ?Type|\bTYPO3\b|\bLiferay\b|\bCMS\b|\bMagento\b|\bAdobe (?:Commerce|Experience)|\bAdminer\b|\bEC-CUBE\b|\bDjango|\bSylius\b|\byii2|\bADOdb\b|\bHalo\b|\bGROWI\b|\bShopify\b|\bcontributed project\b|\bW3C\b|\bGroupSession\b/i],
    ['cloud', /\bAWS\b|\bAmazon\b|\bAzure\b|\bGitLab\b|\bGitHub\b|\bForgejo\b|\bDocker\b|\bDozzle\b|\bKubernetes\b|\bOpenShift\b|\bNode\.?js\b|\bVite\b|\bNext\.js\b|\bReact\w*|\bArgo\b|\bTeamCity\b|\bJenkins\b|\bnpm\b|\bPyPI\b|\bPython\b|\bPerl\b|\bRuby\b|\bPuppet\b|\bChef\b|\bLiteLLM\b|\bdify\b|\bLangChain\b|\bSysbox\b|\bSageMaker\b|\baws-|\bs2n-|\bKiro\b|\bStrands\b|\bDeep Java\b|\borjson\b|\bNVIDIA\b|\bAI (?:Guardrails|agent)|\bOpenSearch\b|\bMedia Resource Manager\b/i],
    ['apps', /\bOutlook\b|\bAcrobat\b|\bAdobe Products\b|\bPhotoshop\b|\b7-Zip\b|\bKeePass\w*|\bWhatsApp\b|\bTelegram\b|\bWeChat\b|\bLibreOffice\b|\beDrawings\b|\bONLYOFFICE\b|\bMicrosoft (?:Office|Word|Excel)\b|\bVMware Workstation\b|\bZoom\b|\bWinRAR\b|\bClam ?AntiVirus\b|\bGoogle Messages\b|\bFileMaker\b|\bOpenSign\b/i],
    ['servers', /IIS\b|\bMariaDB\b|\bISS Flaw\b|\bExchange\b|\bSharePoint\b|\.NET\b|\bSAP\b|\bOracle\w*|\bVMware\b|\bvCenter\b|\bESXi?\b|\bServiceNow\b|\bPaperCut\b|\bMongoDB\b|\bPostgreSQL\b|\bMySQL\b|\bSQL Server\b|\bRedis\b|\bHitachi\b|\bJP1\b|\bHiRDB\b|\bCosminexus\b|\bCOBOL2002\b|\bVeeam\b|\bAcronis\b|\bSynology\b|\bQNAP\b|\bNAS\b|\bSolarWinds\b|\bSplunk\b|\bGrafana\b|\bTomcat\b|\bApache\b|\bWebSphere\b|\bIBM\b|\bZimbra\b|\bCrushFTP\b|\bHFS\b|\bGeoServer\b|\bXen\b|\bKeycloak\b|\bAuthentik\b|\bPing ?(?:Identity|AM)\b|\bIdira\b|\bTanium\b|\bQuantum CatDV\b|\bCatDV\b|\bProgress\b|\bHTTP\/2\b|\bPerfex\b|\bMendix\b|\bSamba\b|\bMailgoose\b/i],
    ['devices', /\biOS\b|\biPhones?\b|\biPads?\b|\bmacOS\b|\bApple\b|\bAndroid\b|\bKernelSU\b|\bWindows\b|\bLinux\b|\bUbuntu\b|\bUSN-\d|\bDebian\b|\bRed Hat\b|\bRHSA\b|\bChromeOS\b|\bSmartOS\b|\bBlastDoor\b|\be2fsprogs\b|\bHP\b|\bSMB\b|\bGNU C Library\b|\blibheif\b|\bRemote Desktop\b|\bMailslot\b|\bOpenSSL\b|\bOpenSSH\b|\bDropbear\b|\bMicrosoft\b/i],
];
const find = text => KINDS.find(([, re]) => re.test(text))?.[0];

/** A vendor's own advisory may leave its name out of the title. The summary is read only when the title is just a CVE number. */
export const kindOf = ({ title = '', contentSnippet, section, source }) =>
    find(title) || (section === 'advisories' && find(source || '')) || (/^\s*CVE-[\d-]+\s*$/.test(title) && find((contentSnippet || '').slice(0, 200))) || 'other';
