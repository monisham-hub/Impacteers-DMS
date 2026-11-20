/**
 * Impacteers LMS — Legal Management System
 * World-Class Centered Login & Stakeholder Selection Page
 * Designed with senior UI/UX aesthetics, glassmorphism, and responsive centering
 */

import { DEPARTMENTS } from '../constants.js';

export function renderLoginPage() {
  const deptOptionsHtml = DEPARTMENTS.map(
    d => `<option value="${d.id}">${d.name} (${d.description})</option>`
  ).join('');

  return `
    <div style="
      min-height: 100vh;
      width: 100vw;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at 50% 10%, #1E293B 0%, #0F172A 70%, #020617 100%);
      padding: 32px 16px;
      box-sizing: border-box;
      position: fixed;
      inset: 0;
      overflow-y: auto;
    ">
      
      <!-- Glowing Ambient Background Accents -->
      <div style="
        position: absolute;
        top: 15%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 480px;
        height: 480px;
        background: radial-gradient(circle, rgba(37, 99, 235, 0.18) 0%, rgba(37, 99, 235, 0) 70%);
        pointer-events: none;
        filter: blur(40px);
      "></div>

      <!-- Centered Glassmorphic Card -->
      <div style="
        position: relative;
        width: 100%;
        max-width: 490px;
        background: rgba(255, 255, 255, 0.98);
        border: 1px solid rgba(255, 255, 255, 0.8);
        border-radius: 20px;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.2);
        padding: 36px 32px;
        box-sizing: border-box;
        margin: auto;
        animation: loginCardFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      ">
        
        <!-- Header & Logo -->
        <div style="text-align: center; margin-bottom: 22px;">
          <div style="display: inline-block; margin-bottom: 10px;">
            <img src="./assets/impacteers-logo.png" alt="Impacteers Logo" style="height: 50px; width: auto; display: block; margin: 0 auto;" />
          </div>
          
          <h1 style="font-size: 23px; font-weight: 800; color: #0F172A; letter-spacing: -0.02em; margin: 0 0 4px 0;">
            Impacteers DMS
          </h1>
          
          <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 4px;">
            <span style="font-size: 13px; color: #64748B; font-weight: 500;">
              Document Management System
            </span>
            <span style="font-size: 10px; font-weight: 700; color: #2563EB; background: #EFF6FF; border: 1px solid #DBEAFE; padding: 1px 6px; border-radius: 4px;">
              Enterprise Suite
            </span>
          </div>
        </div>

        <!-- Auth Tabs (Sign In / Sign Up) -->
        <div style="
          display: flex;
          background: #F1F5F9;
          padding: 4px;
          border-radius: 12px;
          margin-bottom: 22px;
          gap: 4px;
        ">
          <button 
            type="button" 
            id="tab-btn-signin"
            style="
              flex: 1;
              padding: 9px 12px;
              border: none;
              border-radius: 8px;
              font-size: 13.5px;
              font-weight: 700;
              cursor: pointer;
              background: #FFFFFF;
              color: #1E293B;
              box-shadow: 0 1px 3px rgba(0,0,0,0.1);
              transition: all 0.2s ease;
            "
          >
            Sign In
          </button>
          <button 
            type="button" 
            id="tab-btn-signup"
            style="
              flex: 1;
              padding: 9px 12px;
              border: none;
              border-radius: 8px;
              font-size: 13px;
              font-weight: 600;
              cursor: pointer;
              background: transparent;
              color: #64748B;
              transition: all 0.2s ease;
            "
          >
            Request Login Access
          </button>
        </div>

        <!-- 1. Sign In Form -->
        <form id="login-form">
          <div class="form-group" style="margin-bottom: 16px;">
            <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
              Email or Username
            </label>
            <div style="position: relative;">
              <input 
                type="email" 
                id="login-email" 
                class="form-input" 
                placeholder="name@impacteers.club" 
                style="padding: 11px 14px 11px 36px; font-size: 13.5px; border-radius: 10px; border: 1.5px solid #CBD5E1;" 
                value="" 
                required 
              />
              <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 14px; color: #94A3B8;">✉️</span>
            </div>
          </div>

          <div class="form-group" style="margin-bottom: 20px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label class="form-label" style="font-size: 12.5px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em; margin: 0;">
                Password
              </label>
              <a href="javascript:void(0)" onclick="alert('Default demo password is: test@123\n\nIf you need a reset, please contact your Legal Admin.')" style="font-size: 12px; color: #2563EB; text-decoration: none; font-weight: 600;">
                Forgot Password?
              </a>
            </div>
            <div style="position: relative;">
              <input 
                type="password" 
                id="login-password" 
                class="form-input" 
                placeholder="Enter password (default: test@123)" 
                style="padding: 11px 40px 11px 36px; font-size: 13.5px; border-radius: 10px; border: 1.5px solid #CBD5E1;" 
                value="" 
                required 
              />
              <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 14px; color: #94A3B8;">🔒</span>
              <button 
                type="button" 
                id="toggle-password-visibility-btn" 
                style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; font-size: 15px; color: #64748B; padding: 4px;"
                title="Show / Hide password"
              >
                👁️
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            id="login-submit-btn"
            class="btn btn-primary" 
            style="
              width: 100%; 
              padding: 12px; 
              font-size: 14px; 
              font-weight: 700; 
              border-radius: 10px; 
              background: linear-gradient(135deg, #2563EB, #1D4ED8);
              box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
              border: none;
              cursor: pointer;
              transition: all 0.15s ease;
            "
          >
            Sign In to Workspace
          </button>

          <!-- 1-Click Demo Quick Login Section -->
          <div style="margin-top: 22px; padding-top: 16px; border-top: 1px dashed #CBD5E1;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
              <span style="font-size: 11px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.05em;">
                ⚡ 1-Click Quick Demo Sign In
              </span>
              <span class="badge badge-blue" style="font-size: 10px; padding: 1px 6px;">test@123</span>
            </div>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <button type="button" class="demo-quick-login-btn" data-email="monisha.m@impacteers.com" data-password="test@123" style="
                display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #E2E8F0; background: #F8FAFC; cursor: pointer; text-align: left; transition: all 0.15s ease;
              ">
                <span style="font-size: 18px;">⚖️</span>
                <div style="overflow: hidden;">
                  <div style="font-weight: 700; font-size: 12px; color: #0F172A; line-height: 1.2;">Monisha</div>
                  <div style="font-size: 10.5px; color: #2563EB; font-weight: 600;">Legal Manager</div>
                </div>
              </button>

              <button type="button" class="demo-quick-login-btn" data-email="chairman@impacteers.club" data-password="test@123" style="
                display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #E2E8F0; background: #F8FAFC; cursor: pointer; text-align: left; transition: all 0.15s ease;
              ">
                <span style="font-size: 18px;">🏛️</span>
                <div style="overflow: hidden;">
                  <div style="font-weight: 700; font-size: 12px; color: #0F172A; line-height: 1.2;">Chairman</div>
                  <div style="font-size: 10.5px; color: #7C3AED; font-weight: 600;">Executive View</div>
                </div>
              </button>

              <button type="button" class="demo-quick-login-btn" data-email="edwin@impacteers.club" data-password="test@123" style="
                display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #E2E8F0; background: #F8FAFC; cursor: pointer; text-align: left; transition: all 0.15s ease;
              ">
                <span style="font-size: 18px;">🤝</span>
                <div style="overflow: hidden;">
                  <div style="font-weight: 700; font-size: 12px; color: #0F172A; line-height: 1.2;">Edwin</div>
                  <div style="font-size: 10.5px; color: #059669; font-weight: 600;">HR User</div>
                </div>
              </button>

              <button type="button" class="demo-quick-login-btn" data-email="vikram.singh@impacteers.club" data-password="test@123" style="
                display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #E2E8F0; background: #F8FAFC; cursor: pointer; text-align: left; transition: all 0.15s ease;
              ">
                <span style="font-size: 18px;">⚙️</span>
                <div style="overflow: hidden;">
                  <div style="font-weight: 700; font-size: 12px; color: #0F172A; line-height: 1.2;">Vikram</div>
                  <div style="font-size: 10.5px; color: #D97706; font-weight: 600;">Engineering</div>
                </div>
              </button>
            </div>
          </div>

          <div style="text-align: center; margin-top: 18px; font-size: 13px; color: #64748B;">
            Need new user access? 
            <a href="javascript:void(0)" id="switch-to-signup-link" style="color: #2563EB; font-weight: 700; text-decoration: none; margin-left: 4px;">
              Request Login Access
            </a>
          </div>
        </form>

        <!-- 2. Request Login Access Form -->
        <form id="signup-form" style="display: none;">
          <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 10px; padding: 10px 12px; margin-bottom: 14px; font-size: 12px; color: #1E40AF; line-height: 1.4;">
            ℹ️ All login requests require manual verification and approval from the <strong>Legal Admin</strong> before access is granted.
          </div>

          <div class="form-group" style="margin-bottom: 12px;">
            <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
              Full Name <span style="color: #EF4444;">*</span>
            </label>
            <div style="position: relative;">
              <input 
                type="text" 
                id="signup-name" 
                class="form-input" 
                placeholder="e.g. Alex Johnson" 
                style="padding: 9px 12px 9px 34px; font-size: 13px; border-radius: 8px; border: 1.5px solid #CBD5E1;" 
                required 
              />
              <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 13px; color: #94A3B8;">👤</span>
            </div>
          </div>

          <div class="form-group" style="margin-bottom: 12px;">
            <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
              Official Email <span style="color: #EF4444;">*</span>
            </label>
            <div style="position: relative;">
              <input 
                type="email" 
                id="signup-email" 
                class="form-input" 
                placeholder="e.g. alex@impacteers.club" 
                style="padding: 9px 12px 9px 34px; font-size: 13px; border-radius: 8px; border: 1.5px solid #CBD5E1;" 
                required 
              />
              <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 13px; color: #94A3B8;">✉️</span>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
            <div class="form-group" style="margin: 0;">
              <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
                Current Department / Organisation <span style="color: #EF4444;">*</span>
              </label>
              <select 
                id="signup-department" 
                class="form-select"
                style="padding: 9px 10px; font-size: 12.5px; border-radius: 8px; border: 1.5px solid #CBD5E1;"
                required
              >
                ${deptOptionsHtml}
              </select>
            </div>

            <div class="form-group" style="margin: 0;">
              <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
                Designation / Role <span style="color: #EF4444;">*</span>
              </label>
              <input 
                type="text" 
                id="signup-designation" 
                class="form-input" 
                placeholder="e.g. Legal Executive" 
                style="padding: 9px 10px; font-size: 12.5px; border-radius: 8px; border: 1.5px solid #CBD5E1;" 
                required 
              />
            </div>
          </div>

          <div class="form-group" style="margin-bottom: 12px;">
            <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 4px;">
              Departments / Databases Access Required <span style="color: #EF4444;">*</span>
            </label>
            <div style="
              background: #F8FAFC; 
              border: 1.5px solid #CBD5E1; 
              border-radius: 8px; 
              padding: 8px 10px; 
              display: grid; 
              grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); 
              gap: 6px 10px;
              max-height: 120px;
              overflow-y: auto;
            ">
              ${DEPARTMENTS.map(d => `
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #334155; cursor: pointer; user-select: none;">
                  <input type="checkbox" name="signup-requested-dept" value="${d.id}" class="signup-dept-checkbox" />
                  <span>${d.name}</span>
                </label>
              `).join('')}
            </div>
            <div style="font-size: 11px; color: #64748B; margin-top: 4px;">
              Select one or multiple department databases you need access to.
            </div>
          </div>

          <div class="form-group" style="margin-bottom: 12px;">
            <label class="form-label" style="font-size: 12px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
              Reason for Request <span style="color: #EF4444;">*</span>
            </label>
            <textarea 
              id="signup-reason" 
              class="form-input" 
              rows="2"
              placeholder="State why you need login access to the software..." 
              style="padding: 9px 12px; font-size: 12.5px; border-radius: 8px; border: 1.5px solid #CBD5E1; resize: vertical;" 
              required
            ></textarea>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px;">
            <div class="form-group" style="margin: 0;">
              <label class="form-label" style="font-size: 11.5px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
                Password <span style="color: #EF4444;">*</span>
              </label>
              <input 
                type="password" 
                id="signup-password" 
                class="form-input" 
                placeholder="min. 6 chars" 
                minlength="6"
                style="padding: 8px 10px; font-size: 12.5px; border-radius: 8px; border: 1.5px solid #CBD5E1;" 
                required 
              />
            </div>

            <div class="form-group" style="margin: 0;">
              <label class="form-label" style="font-size: 11.5px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.04em;">
                Confirm <span style="color: #EF4444;">*</span>
              </label>
              <input 
                type="password" 
                id="signup-confirm-password" 
                class="form-input" 
                placeholder="confirm" 
                minlength="6"
                style="padding: 8px 10px; font-size: 12.5px; border-radius: 8px; border: 1.5px solid #CBD5E1;" 
                required 
              />
            </div>
          </div>

          <button 
            type="submit" 
            id="signup-submit-btn"
            class="btn btn-primary" 
            style="
              width: 100%; 
              padding: 11px; 
              font-size: 13.5px; 
              font-weight: 700; 
              border-radius: 10px; 
              background: linear-gradient(135deg, #2563EB, #1D4ED8);
              box-shadow: 0 4px 14px rgba(37, 99, 235, 0.3);
              border: none;
              cursor: pointer;
            "
          >
            Submit Access Request
          </button>

          <div style="text-align: center; margin-top: 14px; font-size: 12.5px; color: #64748B;">
            Already have approved login access? 
            <a href="javascript:void(0)" id="switch-to-signin-link" style="color: #2563EB; font-weight: 700; text-decoration: none; margin-left: 4px;">
              Sign In
            </a>
          </div>
        </form>

      </div>

    </div>
  `;
}
