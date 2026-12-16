import { useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  GraduationCap,
  Sparkles,
  Lock,
  User,
  Mail,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Award,
  BookOpen,
  Briefcase,
  Globe,
  FileText,
  Upload,
  FileCheck2,
  Trash2,
  X
} from 'lucide-react';
import { useCreatorAuth } from '../../../context/CreatorAuthContext';
import './CreatorAuth.css';

const STUDENT_PORTAL_URL =
  import.meta.env.VITE_STUDENT_UI_URL ||
  import.meta.env.VITE_STUDENT_PORTAL_URL ||
  'http://localhost:5175';
const ADMIN_PORTAL_URL =
  import.meta.env.VITE_ADMIN_UI_URL ||
  import.meta.env.VITE_ADMIN_PORTAL_URL ||
  'http://localhost:5173';

const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 MB per document
const MAX_TOTAL_BYTES = 8 * 1024 * 1024; // 8 MB combined

const ACCEPTED_DOC_TYPES = '.pdf,.doc,.docx,.png,.jpg,.jpeg';

function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export default function CreatorRegister() {
  const navigate = useNavigate();
  const { register, loading } = useCreatorAuth();

  const cvInputRef = useRef(null);
  const certInputRef = useRef(null);

  const [currentStep, setCurrentStep] = useState(1);
  const [submittedApplication, setSubmittedApplication] = useState(null);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    contactNumber: '',
    password: '',
    confirmPassword: '',
    qualifications: '',
    experienceYears: '3',
    preferredSubjects: '',
    skills: '',
    portfolioUrl: '',
    bio: ''
  });

  const [documents, setDocuments] = useState([]);
  const [previewDoc, setPreviewDoc] = useState(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleFileUpload = async (e, category) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (selectedFiles.length === 0) return;

    setErrorMessage('');

    const existingWithoutReplacedCv =
      category === 'CV'
        ? documents.filter((d) => d.category !== 'CV')
        : documents;

    let runningBytes = existingWithoutReplacedCv.reduce(
      (sum, d) => sum + (Number(d.size) || 0),
      0
    );

    const newDocs = [];
    for (const file of selectedFiles) {
      if (file.size > MAX_FILE_BYTES) {
        setErrorMessage(
          `"${file.name}" exceeds the 3 MB per-file limit. Please upload a smaller PDF or image.`
        );
        return;
      }
      if (runningBytes + file.size > MAX_TOTAL_BYTES) {
        setErrorMessage(
          'Total uploaded documents exceed 8 MB. Please remove a file or upload smaller copies.'
        );
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        runningBytes += file.size;
        newDocs.push({
          id: `${category.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          category,
          label: category === 'CV' ? 'CV / Resume' : 'Qualification Certificate',
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl,
          uploadedAt: new Date().toISOString()
        });
      } catch (err) {
        setErrorMessage(err.message || 'Failed reading uploaded file.');
        return;
      }
    }

    setDocuments([...existingWithoutReplacedCv, ...newDocs]);
  };

  const handleRemoveDocument = (docId) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setErrorMessage('Please provide your full first and last name.');
      return;
    }

    if (!formData.email.trim() || !formData.email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (formData.password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }

    setCurrentStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!formData.qualifications.trim()) {
      setErrorMessage('Please state your highest qualification or degree.');
      return;
    }

    if (!formData.preferredSubjects.trim()) {
      setErrorMessage('Please specify your preferred teaching subjects.');
      return;
    }

    if (documents.length === 0) {
      setErrorMessage(
        'Please upload your CV/Resume or at least one qualification certificate so administrators can verify your credentials.'
      );
      return;
    }

    try {
      const result = await register({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        username: formData.username.trim() || formData.email.split('@')[0],
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        contactNumber: formData.contactNumber.trim() || '0770000000',
        qualifications: formData.qualifications.trim(),
        experienceYears: formData.experienceYears,
        preferredSubjects: formData.preferredSubjects.trim(),
        skills: formData.skills.trim(),
        portfolioUrl: formData.portfolioUrl.trim(),
        bio: formData.bio.trim(),
        verificationDocuments: documents
      });

      if (result.isPendingApproval || result.accountStatus === 'PENDING_VERIFICATION') {
        setSubmittedApplication({
          name: `${formData.firstName.trim()} ${formData.lastName.trim()}`,
          email: formData.email.trim().toLowerCase(),
          username: formData.username.trim() || formData.email.split('@')[0],
          qualifications: formData.qualifications.trim(),
          experienceYears: formData.experienceYears,
          subjects: formData.preferredSubjects.trim(),
          skills: formData.skills.trim(),
          documents: documents.map((d) => ({
            name: d.name,
            label: d.label,
            size: d.size
          })),
          date: new Date().toLocaleDateString()
        });
      } else {
        setSuccessMessage(result.message || 'Registration successful! Redirecting to Creator Studio...');
        window.setTimeout(() => {
          navigate('/creator-dashboard');
        }, 1200);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed. Please check your details and try again.');
    }
  };

  const cvDocument = documents.find((d) => d.category === 'CV');
  const certificateDocuments = documents.filter((d) => d.category !== 'CV');

  // Render Submitted Confirmation Screen
  if (submittedApplication) {
    return (
      <div className="creator-auth-page">
        <div className="creator-auth-container register-wide">
          <div className="submitted-card">
            <div className="submitted-icon-wrapper">
              <CheckCircle2 size={38} />
            </div>

            <div className="creator-brand-badge">
              <Sparkles size={14} /> Application Submitted
            </div>

            <h1 className="submitted-title">Application Sent to Administrators</h1>
            <p className="submitted-desc">
              Thank you for applying to become an EduGenAI Content Creator. Your full educator profile and supporting qualification documents have been forwarded to the Admin Portal for verification and approval.
            </p>

            <div className="application-summary-box">
              <h5>Applicant Summary</h5>
              <div className="summary-row">
                <span>Educator Name:</span>
                <strong>{submittedApplication.name}</strong>
              </div>
              <div className="summary-row">
                <span>Account Email:</span>
                <strong>{submittedApplication.email}</strong>
              </div>
              <div className="summary-row">
                <span>Highest Qualification:</span>
                <strong>{submittedApplication.qualifications}</strong>
              </div>
              <div className="summary-row">
                <span>Teaching Experience:</span>
                <strong>{submittedApplication.experienceYears} Years</strong>
              </div>
              <div className="summary-row">
                <span>Preferred Subjects:</span>
                <strong>{submittedApplication.subjects}</strong>
              </div>
              <div className="summary-row">
                <span>Uploaded Proof Documents:</span>
                <strong>
                  {submittedApplication.documents.length} file
                  {submittedApplication.documents.length === 1 ? '' : 's'} attached
                </strong>
              </div>
              {submittedApplication.documents.length > 0 && (
                <div className="submitted-docs-pills">
                  {submittedApplication.documents.map((doc, idx) => (
                    <span key={`${doc.name}-${idx}`} className="submitted-doc-chip">
                      <FileCheck2 size={13} />
                      {doc.label}: {doc.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="summary-row">
                <span>Date Submitted:</span>
                <strong>{submittedApplication.date}</strong>
              </div>
            </div>

            <div className="review-timeline">
              <div className="timeline-item">
                <div className="timeline-dot done">✓</div>
                <div className="timeline-content">
                  <h4>1. Profile &amp; Documents Submitted</h4>
                  <p>Your qualifications, CV, and certificates are stored securely for Admin review.</p>
                </div>
              </div>

              <div className="timeline-item">
                <div className="timeline-dot current">2</div>
                <div className="timeline-content">
                  <h4>2. Administrator Approval (Pending)</h4>
                  <p>Platform administrators review your credentials and approve your creator access.</p>
                </div>
              </div>

              <div className="timeline-item">
                <div className="timeline-dot upcoming">3</div>
                <div className="timeline-content">
                  <h4>3. Creator Studio Access Enabled</h4>
                  <p>Once approved by an administrator, sign in to start building courses and AI activities.</p>
                </div>
              </div>
            </div>

            <div className="form-step-actions" style={{ justifyContent: 'center', gap: '16px' }}>
              <Link to="/login" className="btn-creator-primary" style={{ textDecoration: 'none', width: 'auto', padding: '12px 28px' }}>
                Go to Creator Sign In
              </Link>
              <a href={STUDENT_PORTAL_URL} className="btn-creator-secondary" style={{ textDecoration: 'none' }}>
                Visit Learning Portal
              </a>
            </div>
          </div>
        </div>

        <div className="creator-security-badge">
          <ShieldCheck size={16} />
          <span>EduGenAI Administrator Moderated Verification System</span>
        </div>
      </div>
    );
  }

  return (
    <div className="creator-auth-page">
      <div className="creator-auth-container register-wide">
        {/* Brand Header */}
        <div className="creator-brand-header">
          <div className="creator-logo-icon">
            <GraduationCap size={28} />
          </div>
          <div className="creator-brand-badge">
            <Sparkles size={14} /> Educator Onboarding
          </div>
          <h1 className="creator-title">Apply as Content Creator</h1>
          <p className="creator-subtitle">
            Submit your educator qualifications, skills, CV, and certificates for administrator approval.
          </p>
        </div>

        {/* Stepper Tabs */}
        <div className="register-stepper">
          <div
            className={`stepper-step ${currentStep === 1 ? 'active' : 'completed'}`}
            onClick={() => setCurrentStep(1)}
          >
            <span>1</span> Account Details
          </div>
          <div className="stepper-divider" />
          <div
            className={`stepper-step ${currentStep === 2 ? 'active' : ''}`}
            onClick={() => {
              if (formData.firstName && formData.email && formData.password.length >= 8) {
                setCurrentStep(2);
              }
            }}
          >
            <span>2</span> Qualifications, Skills &amp; Documents
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="creator-auth-alert error" style={{ marginBottom: '20px' }}>
            <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="creator-auth-alert success" style={{ marginBottom: '20px' }}>
            <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* STEP 1: Account Credentials */}
        {currentStep === 1 && (
          <form className="creator-form" onSubmit={handleNextStep}>
            <div className="form-grid-2">
              <div className="input-field-group">
                <label className="input-label" htmlFor="firstName">
                  First Name *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <User size={18} />
                  </span>
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    className="creator-input"
                    placeholder="e.g. Alex"
                    value={formData.firstName}
                    onChange={handleChange}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="input-field-group">
                <label className="input-label" htmlFor="lastName">
                  Last Name *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <User size={18} />
                  </span>
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    className="creator-input"
                    placeholder="e.g. Rivers"
                    value={formData.lastName}
                    onChange={handleChange}
                    disabled={loading}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="input-field-group">
                <label className="input-label" htmlFor="username">
                  Preferred Username
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <User size={18} />
                  </span>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    className="creator-input"
                    placeholder="alex_rivers"
                    value={formData.username}
                    onChange={handleChange}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="input-field-group">
                <label className="input-label" htmlFor="email">
                  Email Address *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <Mail size={18} />
                  </span>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="creator-input"
                    placeholder="alex.rivers@edugenai.com"
                    value={formData.email}
                    onChange={handleChange}
                    disabled={loading}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="input-field-group">
              <label className="input-label" htmlFor="contactNumber">
                Contact Phone Number
              </label>
              <div className="input-wrapper">
                <span className="input-icon-left">
                  <Phone size={18} />
                </span>
                <input
                  id="contactNumber"
                  name="contactNumber"
                  type="tel"
                  className="creator-input"
                  placeholder="0771234567"
                  value={formData.contactNumber}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="input-field-group">
                <label className="input-label" htmlFor="password">
                  Password *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <Lock size={18} />
                  </span>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="creator-input"
                    placeholder="At least 8 characters"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                    disabled={loading}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="input-field-group">
                <label className="input-label" htmlFor="confirmPassword">
                  Confirm Password *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <Lock size={18} />
                  </span>
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="creator-input"
                    placeholder="Re-enter password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                    disabled={loading}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <button type="submit" className="btn-creator-primary">
              Continue to Qualifications &amp; Documents <ArrowRight size={18} />
            </button>
          </form>
        )}

        {/* STEP 2: Professional Qualifications, Skills & Proof Documents */}
        {currentStep === 2 && (
          <form className="creator-form" onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="input-field-group">
                <label className="input-label" htmlFor="qualifications">
                  Highest Qualification / Degree *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <Award size={18} />
                  </span>
                  <input
                    id="qualifications"
                    name="qualifications"
                    type="text"
                    className="creator-input"
                    placeholder="e.g. BSc in Mathematics & Education"
                    value={formData.qualifications}
                    onChange={handleChange}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="input-field-group">
                <label className="input-label" htmlFor="experienceYears">
                  Years of Experience *
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <Briefcase size={18} />
                  </span>
                  <select
                    id="experienceYears"
                    name="experienceYears"
                    className="creator-input"
                    value={formData.experienceYears}
                    onChange={handleChange}
                    disabled={loading}
                  >
                    <option value="1">1 Year</option>
                    <option value="2">2 Years</option>
                    <option value="3">3 Years</option>
                    <option value="5">4-5 Years</option>
                    <option value="8">6-9 Years</option>
                    <option value="10">10+ Years</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="input-field-group">
              <label className="input-label" htmlFor="preferredSubjects">
                Subject Areas / Disciplines *
              </label>
              <div className="input-wrapper">
                <span className="input-icon-left">
                  <BookOpen size={18} />
                </span>
                <input
                  id="preferredSubjects"
                  name="preferredSubjects"
                  type="text"
                  className="creator-input"
                  placeholder="e.g. Mathematics, Environmental Studies, ICT"
                  value={formData.preferredSubjects}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>
            </div>

            <div className="input-field-group">
              <label className="input-label" htmlFor="skills">
                Key Skills &amp; Specializations
              </label>
              <div className="input-wrapper">
                <span className="input-icon-left">
                  <Sparkles size={18} />
                </span>
                <input
                  id="skills"
                  name="skills"
                  type="text"
                  className="creator-input"
                  placeholder="e.g. Curriculum Design, Interactive Quizzes, STEM Pedagogy"
                  value={formData.skills}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Supporting Qualification Documents Section */}
            <div className="doc-upload-section">
              <div className="doc-upload-header">
                <div>
                  <h4>
                    <FileCheck2 size={16} /> Supporting Qualification Documents *
                  </h4>
                  <p>
                    Upload your CV/Resume and qualification certificates (PDF, DOC, DOCX, PNG, JPG · max 3 MB each). These are sent directly to administrators to approve your account.
                  </p>
                </div>
                <span className="doc-count-pill">
                  {documents.length} uploaded
                </span>
              </div>

              <div className="doc-upload-grid">
                {/* CV / Resume Uploader */}
                <div className={`doc-drop-card ${cvDocument ? 'has-files' : ''}`}>
                  <input
                    ref={cvInputRef}
                    type="file"
                    accept={ACCEPTED_DOC_TYPES}
                    onChange={(e) => handleFileUpload(e, 'CV')}
                    style={{ display: 'none' }}
                    disabled={loading}
                  />
                  <div className="doc-drop-icon cv">
                    <FileText size={20} />
                  </div>
                  <div className="doc-drop-copy">
                    <strong>CV / Resume</strong>
                    <span>
                      {cvDocument
                        ? cvDocument.name
                        : 'Upload your updated curriculum vitae'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-doc-upload"
                    onClick={() => cvInputRef.current?.click()}
                    disabled={loading}
                  >
                    <Upload size={14} />
                    {cvDocument ? 'Replace CV' : 'Upload CV'}
                  </button>
                </div>

                {/* Certificates Uploader */}
                <div className={`doc-drop-card ${certificateDocuments.length > 0 ? 'has-files' : ''}`}>
                  <input
                    ref={certInputRef}
                    type="file"
                    accept={ACCEPTED_DOC_TYPES}
                    multiple
                    onChange={(e) => handleFileUpload(e, 'CERTIFICATE')}
                    style={{ display: 'none' }}
                    disabled={loading}
                  />
                  <div className="doc-drop-icon cert">
                    <Award size={20} />
                  </div>
                  <div className="doc-drop-copy">
                    <strong>Qualification Certificates</strong>
                    <span>
                      {certificateDocuments.length > 0
                        ? `${certificateDocuments.length} certificate${certificateDocuments.length === 1 ? '' : 's'} attached`
                        : 'Degrees, diplomas, or teaching certificates (multiple)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-doc-upload"
                    onClick={() => certInputRef.current?.click()}
                    disabled={loading}
                  >
                    <Upload size={14} />
                    Add Certificates
                  </button>
                </div>
              </div>

              {documents.length > 0 && (
                <div className="uploaded-docs-list">
                  {documents.map((doc) => (
                    <div className="uploaded-doc-item" key={doc.id}>
                      <div className="uploaded-doc-info">
                        <span className={`doc-type-tag ${doc.category === 'CV' ? 'cv' : 'cert'}`}>
                          {doc.category === 'CV' ? 'CV' : 'Certificate'}
                        </span>
                        <div className="uploaded-doc-meta">
                          <strong title={doc.name}>{doc.name}</strong>
                          <small>{formatFileSize(doc.size)}</small>
                        </div>
                      </div>

                      <div className="uploaded-doc-actions">
                        {(doc.mimeType?.startsWith('image/') || doc.mimeType === 'application/pdf') && (
                          <button
                            type="button"
                            className="doc-icon-btn"
                            title="Preview document"
                            onClick={() => setPreviewDoc(doc)}
                          >
                            <Eye size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="doc-icon-btn remove"
                          title="Remove document"
                          onClick={() => handleRemoveDocument(doc.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="input-field-group">
              <label className="input-label" htmlFor="portfolioUrl">
                Portfolio / LinkedIn / Sample Lesson URL
              </label>
              <div className="input-wrapper">
                <span className="input-icon-left">
                  <Globe size={18} />
                </span>
                <input
                  id="portfolioUrl"
                  name="portfolioUrl"
                  type="url"
                  className="creator-input"
                  placeholder="https://linkedin.com/in/educator or YouTube / Google Drive"
                  value={formData.portfolioUrl}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="input-field-group">
              <label className="input-label" htmlFor="bio">
                Educator Bio / Statement of Purpose
              </label>
              <div className="input-wrapper" style={{ alignItems: 'flex-start' }}>
                <textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  className="creator-input"
                  style={{ minHeight: '80px', padding: '12px 14px', resize: 'vertical' }}
                  placeholder="Briefly describe your teaching philosophy and why you want to publish courses on EduGenAI..."
                  value={formData.bio}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="form-step-actions">
              <button
                type="button"
                className="btn-creator-secondary"
                onClick={() => setCurrentStep(1)}
                disabled={loading}
              >
                <ArrowLeft size={16} /> Back to Details
              </button>

              <button
                type="submit"
                className="btn-creator-primary"
                style={{ width: 'auto', minWidth: '220px' }}
                disabled={loading}
              >
                {loading ? (
                  'Submitting Application...'
                ) : (
                  <>
                    Submit for Admin Approval <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Footer & Navigation */}
        <div className="creator-auth-footer">
          <p className="switch-auth-mode">
            Already registered?{' '}
            <Link to="/login" className="creator-link">
              Sign In here
            </Link>
          </p>

          <div className="portal-navigation-divider">
            <span>Or switch portal</span>
          </div>

          <div className="portal-switch-links">
            <a href={`${STUDENT_PORTAL_URL}`} className="portal-switch-pill">
              🎓 Student Portal
            </a>
            <a href={`${ADMIN_PORTAL_URL}/login`} className="portal-switch-pill">
              🛡️ Admin Console
            </a>
          </div>
        </div>
      </div>

      <div className="creator-security-badge">
        <ShieldCheck size={16} />
        <span>Content Creators are verified and approved by EduGenAI Administrators</span>
      </div>

      {/* Inline Document Preview Modal */}
      {previewDoc && (
        <div className="doc-preview-overlay" onClick={() => setPreviewDoc(null)}>
          <div className="doc-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="doc-preview-header">
              <div>
                <strong>{previewDoc.name}</strong>
                <span>{previewDoc.label} · {formatFileSize(previewDoc.size)}</span>
              </div>
              <button
                type="button"
                className="doc-preview-close"
                onClick={() => setPreviewDoc(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="doc-preview-body">
              {previewDoc.mimeType?.startsWith('image/') ? (
                <img src={previewDoc.dataUrl} alt={previewDoc.name} />
              ) : (
                <iframe src={previewDoc.dataUrl} title={previewDoc.name} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
