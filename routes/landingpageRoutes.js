// routes/landingpage.route.js  (SERVER code, ES module - Node 13 safe: no ?. or ??)
// HUWAG ilagay sa /public. Hindi ito para sa browser.
import express from 'express';
const router = express.Router();

// ---- adjust these to match your app ----
const ADMIN_URL = '/admindashboard';    // where admins go
const CLIENT_URL = '/clientdashboard';  // where clients go
const ADMIN_ROLE = 'admin';             // value stored in the session for admins

function currentUser(req) {
  return (req.session && req.session.user) ? req.session.user : null;
}

function dashboardFor(user) {
  return user.role === ADMIN_ROLE ? ADMIN_URL : CLIENT_URL;
}

// Landing page: gives the template loggedIn + loginUrl
router.get('/', (req, res) => {
  const user = currentUser(req);
  res.render('landingpage', {
    loggedIn: Boolean(user),
    loginUrl: user ? dashboardFor(user) : '/login'
  });
});

// Already logged in? /login skips the form and goes straight to the dashboard.
// Mount this router BEFORE your existing login routes.
router.get('/login', (req, res, next) => {
  const user = currentUser(req);
  if (user) return res.redirect(dashboardFor(user));
  next();
});

export default router;