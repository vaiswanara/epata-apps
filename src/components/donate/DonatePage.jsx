import React, { useState } from 'react';
import { Home, BookOpen, Heart, Copy, Check, Sparkles } from 'lucide-react';
import { YoutubeIcon } from '../common/YoutubeIcon';

export function DonatePage({ onGoHome, onOpenLibrary, onOpenVideos }) {
  const [activeLang, setActiveLang] = useState('en');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText('9482094290');
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  const handleCopyAcc = () => {
    navigator.clipboard.writeText('30026521646');
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2500);
  };

  return (
    <div 
      className="donate-screen"
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain'
      }}
    >
      <div className="donate-container">
        
        {/* Top Navigation Bar */}
        <div className="donate-top-bar">
          <button 
            type="button" 
            className="donate-nav-btn secondary" 
            onClick={onGoHome}
            title="Go to Home"
          >
            <Home size={15} />
            <span>Home</span>
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              type="button" 
              className="donate-nav-btn" 
              onClick={onOpenLibrary}
              title="Open Notes"
            >
              <BookOpen size={15} />
              <span>Notes</span>
            </button>
            {onOpenVideos && (
              <button 
                type="button" 
                className="donate-nav-btn video-btn" 
                onClick={onOpenVideos}
                title="Open Videos"
              >
                <YoutubeIcon size={15} color="#e50914" />
                <span>Videos</span>
              </button>
            )}
          </div>
        </div>

        {/* Language Tabs Strip */}
        <div className="donate-lang-tabs-wrapper">
          <div className="donate-lang-tabs">
            <button 
              type="button"
              className={`donate-lang-tab ${activeLang === 'en' ? 'active' : ''}`}
              onClick={() => setActiveLang('en')}
            >
              <span>English</span>
            </button>
            <button 
              type="button"
              className={`donate-lang-tab ${activeLang === 'kn' ? 'active' : ''}`}
              onClick={() => setActiveLang('kn')}
            >
              <span>ಕನ್ನಡ</span>
            </button>
            <button 
              type="button"
              className={`donate-lang-tab ${activeLang === 'te' ? 'active' : ''}`}
              onClick={() => setActiveLang('te')}
            >
              <span>తెలుగు</span>
            </button>
          </div>
        </div>

        {/* Content Card */}
        <div className="donate-card">
          <h1 className="donate-title">Support the Learning Journey</h1>

          {/* ENGLISH CONTENT */}
          {activeLang === 'en' && (
            <div className="donate-article">
              <p>
                In the traditional Bharatiya way of living, various modes of sustenance are described, each aligned with one’s inner disposition and values.
              </p>
              <p>
                One among them is <strong className="highlight-text">Amṛta Vṛtti</strong> — a way of living where one receives only what is willingly offered, without asking, expecting, or influencing others in any manner.
              </p>
              <p>
                This approach is rooted in contentment (<em>santoṣa</em>), trust (<em>viśvāsa</em>), and inner sufficiency. It allows knowledge and service to flow freely, without being bound by transactions or obligations.
              </p>
              <p>
                In this spirit, <strong>e-PATA and e-JYOTISHA App</strong> is created as a humble effort to make the learning of Vedic Astrology accessible to students. This platform is completely free to use, and no fee is required or expected at any stage.
              </p>
              <p>
                The intention is only to share knowledge, encourage reflection, and support sincere learners on their journey.
              </p>
              <p>
                If you feel that this effort has been meaningful or beneficial to your learning, and if you wish to support it, you may do so as a voluntary offering, according to your own inner feeling.
              </p>
              <p>
                Your contribution is not a payment, nor an obligation — it is simply an expression of goodwill.
              </p>
              <p className="donate-summary-line">
                There is no expectation — only acceptance with gratitude.
              </p>

              <div className="donate-signature-block">
                <div className="namaste-icon">🙏</div>
                <div className="author-name">vaiswanara</div>
                <div className="author-tagline">
                  Offered in goodwill • Received with gratitude
                </div>
              </div>
            </div>
          )}

          {/* KANNADA CONTENT */}
          {activeLang === 'kn' && (
            <div className="donate-article kannada-text">
              <p>
                ಭಾರತೀಯ ಜೀವನ ಪದ್ಧತಿಯಲ್ಲಿ ಜೀವನೋಪಾಯಕ್ಕೆ ಹಲವು ಮಾರ್ಗಗಳನ್ನು ವಿವರಿಸಲಾಗಿದೆ. ಪ್ರತಿಯೊಂದು ಮಾರ್ಗವೂ ವ್ಯಕ್ತಿಯ ಸ್ವಭಾವ ಮತ್ತು ಮೌಲ್ಯಗಳೊಂದಿಗೆ ಸಂಬಂಧ ಹೊಂದಿದೆ.
              </p>
              <p>
                ಅವುಗಳಲ್ಲಿ ಒಂದು <strong className="highlight-text">ಅಮೃತ ವೃತ್ತಿ</strong> — ಯಾವುದೇ ನಿರೀಕ್ಷೆಯಿಲ್ಲದೆ, ಕೇಳದೇ, ಒತ್ತಾಯಿಸದೇ, ಯಾರಾದರೂ ಸ್ವಯಂ ಇಚ್ಛೆಯಿಂದ ನೀಡಿದರೆ ಮಾತ್ರ ಸ್ವೀಕರಿಸುವ ಜೀವನ ವಿಧಾನ.
              </p>
              <p>
                ಇದು ಸಂತೃಪ್ತಿ, ವಿಶ್ವಾಸ ಮತ್ತು ಆಂತರಿಕ ಪೂರ್ಣತೆ ಮೇಲೆ ಆಧಾರಿತವಾಗಿದೆ. ಈ ವಿಧಾನದಲ್ಲಿ ಜ್ಞಾನ ಮತ್ತು ಸೇವೆ ವ್ಯವಹಾರಗಳಿಗಿಂತ ದೂರವಾಗಿ, ಸ್ವತಂತ್ರವಾಗಿ ಹರಿಯುತ್ತವೆ.
              </p>
              <p>
                ಈ ಭಾವದಿಂದ ಪ್ರೇರಿತವಾಗಿ <strong>e-PATA and e-JYOTISHA App</strong> ಅನ್ನು ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಪರಿಚಯಿಸುವ ವಿನಮ್ರ ಪ್ರಯತ್ನವಾಗಿ ರೂಪಿಸಲಾಗಿದೆ. ಈ ವೇದಿಕೆ ಸಂಪೂರ್ಣ ಉಚಿತವಾಗಿದೆ — ಯಾವುದೇ ಶುಲ್ಕವನ್ನು ನಿರೀಕ್ಷಿಸಲಾಗುವುದಿಲ್ಲ.
              </p>
              <p>
                ಮುಖ್ಯ ಉದ್ದೇಶ ಜ್ಞಾನ ಹಂಚುವುದು, ಚಿಂತನೆಗೆ ಪ್ರೇರೇಪಿಸುವುದು ಮತ್ತು ಸತ್ಯಸಂಧ ವಿದ್ಯಾರ್ಥಿಗಳನ್ನು ಉತ್ತೇಜಿಸುವುದು ಮಾತ್ರ.
              </p>
              <p>
                ಈ ಪ್ರಯತ್ನವು ನಿಮಗೆ ಉಪಯುಕ್ತವಾಗಿದೆ ಎಂದು ನೀವು ಭಾವಿಸಿದರೆ, ಸ್ವಯಂ ಪ್ರೇರಣೆಯಿಂದ ವ್ಯಕ್ತವಾಗುವ ಸಹಾಯವನ್ನು ಕೇವಲ ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ.
              </p>
              <p>
                ಅದು ಪಾವತಿ ಅಲ್ಲ, ಬಾಧ್ಯತೆ ಅಲ್ಲ — ಕೇವಲ ಒಳ್ಳೆಯ ಮನಸ್ಸಿನಿಂದ ನೀಡುವ ಅರ್ಪಣೆ ಮಾತ್ರ.
              </p>
              <p className="donate-summary-line">
                ಯಾವುದೇ ನಿರೀಕ್ಷೆ ಇಲ್ಲ — ಕೇವಲ ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕಾರ ಮಾತ್ರ.
              </p>

              <div className="donate-signature-block">
                <div className="namaste-icon">🙏</div>
                <div className="author-name">vaiswanara</div>
                <div className="author-tagline">
                  ಸದುದ್ದೇಶದಿಂದ ನೀಡಲಾಗಿದೆ • ಕೃತಜ್ಞತೆಯಿಂದ ಸ್ವೀಕರಿಸಲಾಗುತ್ತದೆ
                </div>
              </div>
            </div>
          )}

          {/* TELUGU CONTENT */}
          {activeLang === 'te' && (
            <div className="donate-article telugu-text">
              <p>
                భారతీయ జీవన విధానంలో జీవనోపాధికి అనేక విధానాలు చెప్పబడ్డాయి. ప్రతి విధానం వ్యక్తి స్వభావం, విలువలతో అనుసంధానమై ఉంటుంది.
              </p>
              <p>
                వాటిలో ఒకటి <strong className="highlight-text">అమృత వృత్తి</strong> — ఎటువంటి ఆశ లేకుండా, అడగకుండా, ఒత్తిడి చేయకుండా, ఎవరు స్వచ్ఛందంగా ఇస్తే మాత్రమే స్వీకరించే జీవన విధానం.
              </p>
              <p>
                ఇది సంతోషం (సంతృప్తి), విశ్వాసం, మరియు అంతరపూర్ణత మీద ఆధారపడింది. ఈ విధానంలో జ్ఞానం మరియు సేవ లావాదేవీలకు అతీతంగా, స్వేచ్ఛగా ప్రవహిస్తాయి.
              </p>
              <p>
                ఈ భావంతో ప్రేరణ పొంది <strong>e-PATA and e-JYOTISHA App</strong> ను విద్యార్థులకు అందుబాటులోకి తీసుకురావడానికి ఒక వినమ్ర ప్రయత్నంగా రూపొందించాను. ఈ వేదిక పూర్తిగా ఉచితం — ఎటువంటి ఫీజు ఆశించబడదు.
              </p>
              <p>
                ప్రధాన ఉద్దేశ్యం జ్ఞానం పంచడం, ఆలోచనకు ప్రేరేపించడం, మరియు నిజమైన అభ్యాసకులను ప్రోత్సహించడం మాత్రమే.
              </p>
              <p>
                ఈ ప్రయత్నం మీకు ఉపయుక్తమైందని మీరు భావిస్తే, మీ హృదయం అనుమతించిన విధంగా స్వచ్ఛందంగా సహకారం అందించవచ్చు.
              </p>
              <p>
                అది చెల్లింపు కాదు, బాధ్యత కాదు — కేవలం సదుద్దేశంతో చేసే ఒక అర్పణ మాత్రమే.
              </p>
              <p className="donate-summary-line">
                ఎటువంటి నిరీక్షణ లేదు — కేవలం కృతజ్ఞతతో స్వీకారం మాత్రమే.
              </p>

              <div className="donate-signature-block">
                <div className="namaste-icon">🙏</div>
                <div className="author-name">vaiswanara</div>
                <div className="author-tagline">
                  సదుద్దేశంతో సమర్పణ • కృతజ్ఞతతో స్వీకారం
                </div>
              </div>
            </div>
          )}

          {/* VOLUNTARY SUPPORT CARD & PAYMENT DETAILS */}
          <div className="donate-payment-section">
            <div className="donate-image-wrapper">
              <img 
                src="icons/donate.webp" 
                alt="Voluntary Support Bank and UPI Payment Details" 
                className="donate-banner-img"
              />
            </div>

            {/* Quick Action Copy Buttons */}
            <div className="donate-actions-bar">
              <button 
                type="button" 
                className={`btn-copy-upi ${copiedUpi ? 'copied' : ''}`}
                onClick={handleCopyUpi}
                title="Copy UPI Mobile Number"
              >
                {copiedUpi ? <Check size={16} /> : <Copy size={16} />}
                <span>{copiedUpi ? 'UPI Copied (9482094290) ✓' : 'Copy UPI Number'}</span>
              </button>

              <button 
                type="button" 
                className={`btn-copy-acc ${copiedAcc ? 'copied' : ''}`}
                onClick={handleCopyAcc}
                title="Copy Bank Account Number"
              >
                {copiedAcc ? <Check size={16} /> : <Copy size={16} />}
                <span>{copiedAcc ? 'Account No Copied ✓' : 'Copy Account No'}</span>
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
