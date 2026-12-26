export type AttackChannel =
  | 'SMS'
  | 'WhatsApp'
  | 'Voice'
  | 'Video'
  | 'Email'
  | 'QR / PDF'
  | 'Social';

export type KillChainStage = 'Lure' | 'Impersonation' | 'Takeover' | 'Exfiltration' | 'Mule Handoff';
export type SeverityLevel = 'critical' | 'high' | 'medium';

export interface RegionalScamTypology {
  id: string;
  code: string;
  title: string;
  corridor: string;
  channel: AttackChannel;
  stage: KillChainStage;
  severity: SeverityLevel;
  riskScore: number;
  defangedExample: string;
  summary: string;
  indicators: string[];
  defenseAction: string;
}

export const REGIONAL_SCAM_TYPOLOGIES: RegionalScamTypology[] = [
  {
    id: 'cross-border-mule-handoff',
    code: 'REG-01',
    title: 'Cross-Border Investment Lure with Instant-Rail Mule Handoff',
    corridor: 'SADC / Cross-Border',
    channel: 'Social',
    stage: 'Mule Handoff',
    severity: 'critical',
    riskScore: 96,
    defangedExample: 'hxxps://fx-yield-desk[.]example/sadc-onboarding',
    summary:
      'Recruits victims via paid social ads and Telegram/WhatsApp groups into fake FX or crypto pools, routing funds through local instant-rail or e-wallet mule accounts before rapid cross-border dispersion.',
    indicators: ['Rotating personal EFT beneficiaries', 'Guaranteed daily ROI', 'Off-platform payout pressure'],
    defenseAction: 'Flag beneficiary name mismatches and block rapid split-transfer chains.',
  },
  {
    id: 'authority-vishing-rat',
    code: 'REG-02',
    title: 'Authority Impersonation Voice-Phishing & Remote-Access Takeover',
    corridor: 'South Africa',
    channel: 'Voice',
    stage: 'Takeover',
    severity: 'critical',
    riskScore: 98,
    defangedExample: 'hxxps://support-apk-mirror[.]example/security-patch',
    summary:
      'Callers spoof bank anti-fraud desks, law enforcement, or regulators to induce panic, then trick victims into enabling screen-sharing or sideloading an APK to drain banking apps in real time.',
    indicators: ['Unsolicited security call', 'Request for screen-share/APK', 'Live session overlay prompts'],
    defenseAction: 'Hang up, verify via published banking-app channels, and block sideloaded installers.',
  },
  {
    id: 'safe-account-smish-vish',
    code: 'REG-03',
    title: 'Bank "Safe Account" Smishing-to-Vishing Escalation',
    corridor: 'South Africa',
    channel: 'SMS',
    stage: 'Exfiltration',
    severity: 'critical',
    riskScore: 95,
    defangedExample: 'hxxps://za-fraud-shield[.]example/reverse-auth',
    summary:
      'Pairs a spoofed fraud-alert SMS with an immediate callback telling the victim to move balances into a "ring-fenced safe account" to stop an active compromise.',
    indicators: ['Urgent transfer instruction', 'Caller knows partial account context', 'Refusal to let you call back'],
    defenseAction: 'Banks never ask customers to transfer funds to protect them; terminate and report.',
  },
  {
    id: 'courier-customs-shortlink',
    code: 'REG-04',
    title: 'Courier & Customs Hold Shortlink Chain',
    corridor: 'South Africa / UK',
    channel: 'SMS',
    stage: 'Lure',
    severity: 'high',
    riskScore: 89,
    defangedExample: 'hxxps://parcel-release-za[.]example/pay?ref=482',
    summary:
      'Uses SMS shorteners and multi-hop redirectors to demand a small customs or redelivery fee on a cloned checkout page that harvests card PAN, expiry, and CVV.',
    indicators: ['Multi-hop shortener chain', 'Small fee urgency', 'Lookalike tracking subdomain'],
    defenseAction: 'Inspect hops in Proxy/Fixture mode and track directly on the carrier domain.',
  },
  {
    id: 'sars-efiling-refund-lure',
    code: 'REG-05',
    title: 'Tax Refund & eFiling Portal Impersonation',
    corridor: 'South Africa',
    channel: 'Email',
    stage: 'Impersonation',
    severity: 'high',
    riskScore: 91,
    defangedExample: 'hxxps://efiling-refund-claim[.]example/login',
    summary:
      'Lures taxpayers with an unexpected refund notification pointing to a credential-harvesting portal that captures login details, PINs, and MFA codes.',
    indicators: ['Reply-To/SPF mismatch', 'Unexpected refund CTA', 'Secondary banking PIN prompt'],
    defenseAction: 'Bookmark official revenue portals and reject inbound refund login links.',
  },
  {
    id: 'prepaid-meter-cutoff',
    code: 'REG-06',
    title: 'Prepaid Electricity & Municipal Disconnect Scam',
    corridor: 'South Africa',
    channel: 'SMS',
    stage: 'Lure',
    severity: 'high',
    riskScore: 87,
    defangedExample: 'hxxps://meter-token-restore[.]example/eft',
    summary:
      'Exploits load-shedding and municipal billing anxiety through fake disconnect warnings or discounted voucher links that steal card or EFT credentials.',
    indicators: ['Threatened power cutoff', 'Discounted token claims', 'Unofficial payment gateway'],
    defenseAction: 'Purchase tokens only through verified bank or utility channels.',
  },
  {
    id: 'whatsapp-task-advance-fee',
    code: 'REG-07',
    title: 'WhatsApp Task-Based Recruitment & Advance-Fee Funnel',
    corridor: 'South Africa / Global',
    channel: 'WhatsApp',
    stage: 'Mule Handoff',
    severity: 'high',
    riskScore: 83,
    defangedExample: 'hxxps://wa-task-payouts[.]example/tier-unlock',
    summary:
      'Starts with small "test payouts" for liking media or reviews, then demands escalating deposits to unlock higher commission tiers before cutting off contact.',
    indicators: ['No formal interview', 'Upfront deposit to withdraw', 'Group-chat social proof'],
    defenseAction: 'Treat any job requiring a deposit to release earnings as fraudulent.',
  },
  {
    id: 'bec-invoice-bank-swap',
    code: 'REG-08',
    title: 'Business Email Compromise (BEC) Invoice Bank-Detail Swap',
    corridor: 'Cross-Border / B2B',
    channel: 'Email',
    stage: 'Exfiltration',
    severity: 'critical',
    riskScore: 93,
    defangedExample: 'hxxps://remittance-update-doc[.]example/inv-441',
    summary:
      'Impersonates or hijacks a supplier thread to deliver an updated PDF invoice with new account numbers just ahead of an EFT settlement run.',
    indicators: ['Last-minute banking change', 'Lookalike display name', 'Pressure to bypass callback check'],
    defenseAction: 'Enforce out-of-band voice verification on a previously known vendor number.',
  },
  {
    id: 'sim-swap-otp-interception',
    code: 'REG-09',
    title: 'SIM-Swap & Carrier Impersonation OTP Takeover',
    corridor: 'South Africa',
    channel: 'Voice',
    stage: 'Takeover',
    severity: 'high',
    riskScore: 90,
    defangedExample: 'hxxps://rica-sim-verify[.]example/confirm',
    summary:
      'Combines leaked KYC data and social engineering to port or clone a subscriber line, seizing SMS one-time codes and resetting linked accounts.',
    indicators: ['Sudden no-service blackout', 'Fake carrier verification call', 'Unexpected account alerts'],
    defenseAction: 'Migrate from SMS OTP to app/FIDO2 authenticators and lock SIM changes.',
  },
  {
    id: 'ewallet-reversal-pressure',
    code: 'REG-10',
    title: 'Fake E-Wallet Reversal & Proof-of-Payment Pressure',
    corridor: 'South Africa',
    channel: 'WhatsApp',
    stage: 'Impersonation',
    severity: 'medium',
    riskScore: 78,
    defangedExample: 'hxxps://wallet-reversal-check[.]example/approve',
    summary:
      'Sends doctored transfer receipts claiming an accidental payment and pressures the recipient to click a reversal link or send funds back from a separate wallet.',
    indicators: ['Edited receipt screenshot', 'Conflicting reference IDs', 'Link asks for PIN/OTP'],
    defenseAction: 'Verify balances directly inside the app rather than acting on chat screenshots.',
  },
  {
    id: 'ai-voice-clone-distress',
    code: 'GLB-01',
    title: 'AI Voice-Clone Family Emergency ("Distress") Scam',
    corridor: 'North America / Global',
    channel: 'Voice',
    stage: 'Exfiltration',
    severity: 'critical',
    riskScore: 95,
    defangedExample: 'hxxps://bail-bond-instant[.]example/wire-now',
    summary:
      'Clones a loved one’s voice from short public social media or voicemail clips to stage a kidnapping, crash, or arrest emergency and demand immediate wire, gift-card, or crypto transfers.',
    indicators: ['Extreme panic and secrecy', 'Refusal to allow a callback', 'Non-reversible payment demand'],
    defenseAction: 'Hang up, call the family member on a known number, and use a pre-agreed family code word.',
  },
  {
    id: 'deepfake-celebrity-investment-video',
    code: 'GLB-02',
    title: 'Deepfake Public-Figure Investment Endorsement Video',
    corridor: 'Americas / Global',
    channel: 'Video',
    stage: 'Lure',
    severity: 'critical',
    riskScore: 94,
    defangedExample: 'hxxps://ai-wealth-summit[.]example/live-bonus',
    summary:
      'Uses generative video ads impersonating executives, regulators, or celebrities to promote guaranteed-return crypto or FX platforms on social media feeds.',
    indicators: ['Lip-sync or lighting micro-glitches', 'Guaranteed weekly yield', 'High-pressure onboarding call'],
    defenseAction: 'Verify endorsements via official channels and treat guaranteed-return investment ads as scams.',
  },
  {
    id: 'deepfake-exec-video-bec',
    code: 'GLB-03',
    title: 'Multi-Person Deepfake Executive Video Call (BEC)',
    corridor: 'Americas / APAC / Global',
    channel: 'Video',
    stage: 'Exfiltration',
    severity: 'critical',
    riskScore: 97,
    defangedExample: 'hxxps://confidential-board-sync[.]example/meeting-auth',
    summary:
      'Impersonates CFOs or senior officers on real-time synthetic video calls to authorize confidential, urgent cross-border wire transfers outside normal approval workflows.',
    indicators: ['Unusual off-channel meeting invite', 'Strict confidentiality demand', 'Bypass of dual-signoff controls'],
    defenseAction: 'Require out-of-band callback verification and dual authorization for every non-routine transfer.',
  },
  {
    id: 'ai-interview-deepfake-hiring',
    code: 'GLB-04',
    title: 'AI Deepfake Remote Interview & Network Access Lure',
    corridor: 'North America / Global',
    channel: 'Video',
    stage: 'Takeover',
    severity: 'high',
    riskScore: 86,
    defangedExample: 'hxxps://remote-onboarding-portal[.]example/device-setup',
    summary:
      'Uses real-time voice/video deepfakes during online hiring interviews—often targeting access to corporate networks, repositories, or payroll/equipment funds.',
    indicators: ['Video filter latency on rapid turns', 'Avoids camera-check verification', 'Rushed device/repo access'],
    defenseAction: 'Use live identity verification checks and separate network access grants from onboarding chat links.',
  },
];
