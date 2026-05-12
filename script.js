const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('resumeInput');
const loadingSection = document.getElementById('loadingSection');
const resultsSection = document.getElementById('resultsSection');

const fullNameEl = document.getElementById('fullName');
const emailEl = document.getElementById('email');
const phoneEl = document.getElementById('phone');
const scoreEl = document.getElementById('resumeScore');

const skillsEl = document.getElementById('skills');
const educationEl = document.getElementById('education');
const experienceEl = document.getElementById('experience');

// ======================
// OPEN FILE BROWSER
// ======================

uploadZone.addEventListener('click', () => {
  fileInput.click();
});

// ======================
// FILE SELECT
// ======================

fileInput.addEventListener('change', (e) => {

  const file = e.target.files[0];

  if (file) {
    uploadResume(file);
  }

});

// ======================
// DRAG OVER
// ======================

uploadZone.addEventListener('dragover', (e) => {

  e.preventDefault();

  uploadZone.style.borderColor = '#7c3aed';

});

// ======================
// DRAG LEAVE
// ======================

uploadZone.addEventListener('dragleave', () => {

  uploadZone.style.borderColor = '#e5e7eb';

});

// ======================
// DROP FILE
// ======================

uploadZone.addEventListener('drop', (e) => {

  e.preventDefault();

  uploadZone.style.borderColor = '#e5e7eb';

  const file = e.dataTransfer.files[0];

  if (file) {
    uploadResume(file);
  }

});

// ======================
// UPLOAD FUNCTION
// ======================

async function uploadResume(file) {

  try {

    // SHOW LOADING
    loadingSection.style.display = 'block';
    resultsSection.style.display = 'none';

    // CREATE FORM DATA
    const formData = new FormData();

    formData.append('resume', file);

    // API CALL
    const response = await fetch('/api/parse', {

      method: 'POST',
      body: formData

    });

    const data = await response.json();

    console.log(data);

    // ERROR
    if (!response.ok) {

      alert(data.error || 'Upload failed');

      loadingSection.style.display = 'none';

      return;

    }

    // SHOW DATA
    fullNameEl.textContent = data.fullName || 'Not Found';

    emailEl.textContent = data.email || 'Not Found';

    phoneEl.textContent = data.phone || 'Not Found';

    scoreEl.textContent = data.resumeScore || 0;

    // LISTS
    renderList(skillsEl, data.skills);

    renderList(educationEl, data.education);

    renderList(experienceEl, data.experience);

    // SHOW RESULTS
    // SAVE DATA
    localStorage.setItem(
      'resumeData',
      JSON.stringify(data)
    );
    // REDIRECT
    window.location.href = 'results.html';

  }

  catch (error) {

    console.error(error);

    loadingSection.style.display = 'none';

    alert('Something went wrong');

  }

}

// ======================
// RENDER LIST
// ======================

function renderList(element, items) {

  element.innerHTML = '';

  if (!items || items.length === 0) {

    element.innerHTML = '<li>No data found</li>';

    return;

  }

  items.forEach(item => {

    const li = document.createElement('li');

    li.textContent = item;

    element.appendChild(li);

  });

}