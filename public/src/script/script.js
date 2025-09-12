// const navbar = document.getElementById('navbar');

// window.addEventListener('scroll', function() {
//     if (window.scrollY > 100) {
//         navbar.classList.add('active');
//     } else {
//         navbar.classList.remove('active');
//     }
// });


    const apiBase = "http://localhost:5000";
    

  document.addEventListener('DOMContentLoaded', function () {
    const hamburger = document.querySelector('.hamburgar-menu');
    const navLinks = document.querySelector('.nav-link ul');

    if (hamburger && navLinks) {
      hamburger.addEventListener('click', function () {
        navLinks.classList.toggle('active');
      });
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.hamburgar-menu')) {
        navLinks.classList.remove('active');
        }
      });
  });




    // Theme switcher popup toggle
    const themeToggle = document.querySelector('.theme_toggle');
    const themePopup = document.getElementById('theme-popup');
    const themeIcon = document.querySelector('.theme_toggle i');

    themeToggle.addEventListener('click', () => {
      themePopup.style.display = themePopup.style.display === 'flex' ? 'none' : 'flex';
      console.log(themePopup);
    });

    // Close popup on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav_right')) {
        themePopup.style.display = 'none';
      }
    });

// Theme switch script 

function setTheme(mode) {
  const isLight = mode === 'light';
  const isDark = mode === 'dark';
  const iconClass = isLight ? 'ri-sun-line' : isDark ? 'ri-moon-line' : '';

  if (isLight || isDark) {
    // document.body.style.background = isLight ? 'var(--bg-light)' : 'var(--bg-dark)'; 
    document.body.style.color = isLight ? 'var(--text-light)' : 'var(--text-dark)';
    themeIcon.className = iconClass;
    console.log(mode);
  } else {
    setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
}

// Tag box added script  


const hero = document.querySelector('.hero');
  const box = document.querySelector('.tag-box ul');
  const tagContainer = document.querySelector('.tag-box');
  const input = hero.querySelector('input');
  const submitBtn = document.getElementById("submitBtn");

  let tags = [];


  function createTag(){
    box.innerHTML = ""; 

    const existingSpan = tagContainer.querySelector(".material-symbols-outlined");
    if (existingSpan) {
      existingSpan.remove();
    }

    if (tags.length === 0) {
      let spanTag = document.createElement("span");
      spanTag.textContent = "sentiment_dissatisfied";
      spanTag.classList.add("material-symbols-outlined");
      let placeholder = document.createElement("li");
      placeholder.classList.add("placeholder");
      placeholder.textContent = "I'am alone... Add skills";
      tagContainer.appendChild(spanTag);
      box.appendChild(placeholder);

      return;
    } else {
    
      const existingSpan = tagContainer.querySelector(".material-symbols-outlined");
      if (existingSpan) {
      existingSpan.remove();
      }
    }

    tags.forEach(tag => {
      let liTag = document.createElement("li");
      liTag.textContent = tag;
      liTag.onclick = () => remove(liTag, tag);
      liTag.style.cursor = "pointer";
      box.appendChild(liTag);
    });
  }

  // ✅ Remove tag
  function remove(element, tag){
    tags = tags.filter(t => t !== tag);
    createTag();
  }

  // ✅ Add tag on Enter
  function addTag(e){
  if(e.key === "Enter"){
    console.log("btn clicked");
    e.preventDefault();
    let inputValue = e.target.value.trim();

    if(inputValue.length > 0){
      let newTags = inputValue.split(",").map(t => t.trim()).filter(t => t.length > 0);

      newTags.forEach(tag => {
        if(!tags.includes(tag)){
          tags.push(tag);
        }
      });

      createTag();
    }
    e.target.value = "";
  }
}


  // ✅ Validate + Submit
  function handleSubmit(){
    if(tags.length < 3){
      showWarningAlert();
      return;
    }

    //  API call
     getJobs(tags);

    // Call your API function here
    console.log("Submitting skills:", tags);

    
  }

  
    input.addEventListener("keydown", addTag);

    submitBtn.addEventListener("click", handleSubmit);

 
    createTag();
    input.addEventListener("keyup", addTag);


    // API call linked with backend

   const resultsEl = document.getElementById("results");
   const sec1 = document.getElementById("section1");
   const sec2 = document.getElementById("section2");
   const sec3 = document.getElementById("section3");
   const sec4 = document.getElementById("section4");

   const closeBtn = document.querySelector(".close-btn-card");

    async function getJobs(skills) {
        const loadingEl = document.querySelector(".loading-container"); 
        
        const cardcontainer = document.querySelector(".card-container");

      // Show loader at the very start
      loadingEl.classList.remove("hidden");
      cardcontainer.style.visibility = "visible";
      
      // resultsEl.innerHTML = "";

      try {
        const response = await fetch(`${apiBase}/recommend`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ skills })
        });

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }
        if (response.error) {
          alert(response.error);
        }

        const jobs = await response.json();

        if (!jobs.length) {
          alert("No matching jobs found. Try again.");
          cardcontainer.style.visibility = "hidden";
          return;
        }

        jobs.forEach(job => {
          const card = document.createElement("div");
          card.className = "job-card";

          card.innerHTML = `
            <div class="job-header">
              <h3>${job.role}</h3>
              ${job.score ? `<span class="score">⭐ ${job.score}</span>` : ""}
            </div>

            <p class="job-desc">${job.preview || ""}</p>

            <div class="ideas">
              <b>Ideas:</b>
              <ul>
                ${(job.projectIdeas || [])
                  .map(idea => `<li>${idea}</li>`)
                  .join("") || "<li>None</li>"}
              </ul>
            </div>

            <button class="btn view-details" data-role="${job.role}">View Details</button>
          `;

          resultsEl.appendChild(card);
          closeBtn.style.display = "block";
          document.body.style.overflow = "hidden";
        });

      } catch (err) {
        console.error("❌ Error fetching jobs:", err);
        alert("Server busy. Please try later...");
        cardcontainer.style.visibility = "hidden";
      } finally {
        // Always hide loader
        
        loadingEl.classList.add("hidden"); 
      }
  }

        document.addEventListener("DOMContentLoaded", () => {
          
          document.body.addEventListener("click", (e) => {
            if (e.target.classList.contains("view-details")) {
              const role = e.target.getAttribute("data-role");
              viewJob(role); 
            }
          });
        });


    async function viewJob(role) {
      try {
        const res = await fetch(`/job/${encodeURIComponent(role)}`);

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Server returned ${res.status}: ${text}`);
        }

        const job = await res.json();

        document.getElementById("modalRole").innerText = job.role || "";
        document.getElementById("modalDesc").innerText = job.description || "";

        document.getElementById("modalTech").innerHTML = (job.techStack || [])
          .map(t => `<span class="badge">${t}</span>`).join("");

        document.getElementById("modalKeywords").innerHTML = (job.resumeKeywords || [])
          .map(k => `<span class="badge">${k}</span>`).join("");

        // Projects: expandable style
        document.getElementById("modalProjects").innerHTML = (job.projectIdeas || [])
          .map(p => `
            <div class="project">
              <button onclick="toggleProject(this)">
                ${p.title || ""}
                <span><i class="ri-arrow-down-s-line"></i></span>
              </button>
              <div class="project-content">
                <p>${p.description || ""}</p>
              </div>
            </div>
          `).join("");

        document.getElementById("modalRoadmap").href = job.roadmapLink || "#";

        document.getElementById("jobModal").style.display = "flex";

        document.body.style.overflowY = "hidden";

      } catch (err) {
        console.error("❌ Error loading job details:", err);
        alert("Unable to load job details. Please try again.");
      }
    }

    const closebtn = document.getElementById("close-btn");
    closebtn.addEventListener('click', ()=>{
      document.getElementById("jobModal").style.display = "none";

      document.body.style.overflowY = "auto";
    });

    document.querySelector(".close-btn-card").addEventListener('click',()=>{
      resultsEl.style.display = "none";
    });
      
    

    document.addEventListener("click", (e) => {
      const modal = document.getElementById("jobModal");
      const popup = document.querySelector("#jobModal .popup");

      if (modal.style.display === "flex" && !popup.contains(e.target)) {
        modal.style.display = "none";
      } 
      document.body.style.overflowY = "auto";
    });



    function toggleProject(btn) {
      const content = btn.nextElementSibling;
      const icon = btn.querySelector("span");

      if (content.style.maxHeight) {
        content.style.maxHeight = null;
        icon.classList.remove("rotate");
      } else {
        content.style.maxHeight = content.scrollHeight + "px";
        icon.classList.add("rotate");
      }
    }



    // internet connection checking

    function updateToast(isOnline) {
      const internetToast = document.getElementById('internet-toast');
      const toastIcon = document.getElementById('toast-icon');
      const toastText = document.getElementById('toast-text');

      if (isOnline) {
        toastIcon.classList.add('ri-wifi-line');
        toastText.textContent = "Internet connection online";
        internetToast.classList.remove('offline');
        internetToast.classList.add('active');
        document.body.style.pointerEvents = "";
        document.body.style.overflowY = "auto";
      } else {
        toastIcon.classList.add('ri-wifi-off-line');
        toastText.textContent = "Internet connection is offline";
        internetToast.classList.add('offline');
        internetToast.classList.add('active');
        document.body.style.pointerEvents = "none";
        document.body.style.backgroundColor = "black";
        document.body.style.overflowY = "hidden";

      }
    }

    window.addEventListener('online', () => {
      const internetToast = document.getElementById('internet-toast');
      updateToast(true);
      setTimeout(() => {
        internetToast.classList.remove('active');
      }, 2000);
    });

    window.addEventListener('offline', () => {
      updateToast(false);
    });

    // Initial state
    if (!navigator.onLine) {
      updateToast(false);
    }



    function showWarningAlert() {
      const toast = document.getElementById("toast");
      const progress = toast.querySelector(".progress");

      // Reset progress
      progress.style.transition = "none";
      progress.style.transform = "scaleX(1)";

      // Trigger reflow to restart animation
      void progress.offsetWidth;

      // Show toast
      toast.classList.add("show");

      // Animate progress bar
      setTimeout(() => {
        progress.style.transition = "transform 3s linear";
        progress.style.transform = "scaleX(0)";
        submitBtn.style.cursor = "not-allowed";
        submitBtn.style.userSelect = "none";
      }, 50);

      // Hide after duration
      setTimeout(() => {
     submitBtn.style.cursor = "pointer";
        toast.classList.remove("show");
      }, 3200);
    }
    // const bottomBtn = document.getElementById('bottom-btn');

    // window.addEventListener('scroll', function () {
    //   if (window.scrollY > 80) {
    //     bottomBtn.classList.add('show');
    //   } else {
    //     bottomBtn.classList.remove('show');
    //   }
    // });

    // bottomBtn.addEventListener('click', function () {
    //   window.scrollTo({ top: 0, behavior: 'smooth' });
    // });




// Date change 

document.querySelectorAll('year').textContent = new Date().getFullYear();