// App State
let releaseNotes = [];
let filteredNotes = [];
let currentFilter = 'all';
let searchQuery = '';
let currentLang = 'en';

// UI Strings Translations Map
const uiTranslations = {
    en: {
        title: "BigQuery Update Hub",
        subtitle: "Real-time developer feed & social composer",
        refreshBtn: "Refresh Feed",
        statTotal: "Total Releases",
        statFeatures: "New Features",
        statFixes: "Fixes & Changes",
        statIssues: "Issues & Deprecations",
        searchPlaceholder: "Search release notes by keywords...",
        filterLabel: "Filter Category:",
        filterAll: "All",
        filterFeat: "Features",
        filterChange: "Changes",
        filterFixed: "Fixes",
        filterDep: "Deprecated",
        filterIssue: "Issues",
        emptyTitle: "No Updates Found",
        emptyDesc: "We couldn't find any release notes matching your search or filters. Try adjusting your query.",
        emptyReset: "Reset Filters",
        footerText: "© 2026 BigQuery Update Hub. Fetched from the official Google Cloud BigQuery Release Notes RSS Feed.",
        modalTitle: "Compose Update Tweet",
        modalTextLabel: "Customize your post:",
        modalTagLabel: "Add Tag:",
        modalLimitWarning: "⚠️ Warning: Character count exceeds the 280-character limit. You may need to shorten it to tweet directly.",
        modalCopyBtn: "Copy Text",
        modalPublishBtn: "Post on X",
        toastRefreshSuccess: "Release notes feed refreshed successfully!",
        toastCopied: "Tweet text copied to clipboard!",
        toastCopyFailed: "Failed to copy text. Please select and copy manually.",
        toastOpenX: "Opening X (Twitter) compose window...",
        checkingFeed: "Checking feed...",
        syncedText: "Synced: ",
        tweetPrefix: "📢 BigQuery [{type}]: ",
        tweetPrefixGeneral: "📢 BigQuery Update: ",
        tweetSuffix: "\n\nDetails: ",
        updateWord: "update",
        updatesWord: "updates"
    },
    fr: {
        title: "Hub de Mises à Jour BigQuery",
        subtitle: "Flux développeur en temps réel & compositeur social",
        refreshBtn: "Actualiser le flux",
        statTotal: "Total des versions",
        statFeatures: "Nouveautés",
        statFixes: "Corrections & Modifications",
        statIssues: "Problèmes & Obsolescences",
        searchPlaceholder: "Rechercher dans les notes de version...",
        filterLabel: "Filtrer par catégorie :",
        filterAll: "Tout",
        filterFeat: "Nouveautés",
        filterChange: "Modifications",
        filterFixed: "Corrections",
        filterDep: "Obsolètes",
        filterIssue: "Problèmes",
        emptyTitle: "Aucune mise à jour trouvée",
        emptyDesc: "Nous n'avons trouvé aucune note de version correspondant à votre recherche ou à vos filtres. Essayez d'ajuster votre requête.",
        emptyReset: "Réinitialiser les filtres",
        footerText: "© 2026 Hub de Mises à Jour BigQuery. Récupéré depuis le flux RSS officiel des notes de version de Google Cloud BigQuery.",
        modalTitle: "Composer le tweet de mise à jour",
        modalTextLabel: "Personnaliser votre publication :",
        modalTagLabel: "Ajouter un tag :",
        modalLimitWarning: "⚠️ Attention : Le nombre de caractères dépasse la limite de 280 caractères. Vous devrez peut-être le raccourcir pour publier directement.",
        modalCopyBtn: "Copier le texte",
        modalPublishBtn: "Publier sur X",
        toastRefreshSuccess: "Le flux des notes de version a été actualisé avec succès !",
        toastCopied: "Texte du tweet copié dans le presse-papiers !",
        toastCopyFailed: "Échec de la copie du texte. Veuillez sélectionner et copier manuellement.",
        toastOpenX: "Ouverture de la fenêtre de composition de X (Twitter)...",
        checkingFeed: "Vérification du flux...",
        syncedText: "Synchronisé : ",
        tweetPrefix: "📢 BigQuery [{type}] : ",
        tweetPrefixGeneral: "📢 Mise à jour BigQuery : ",
        tweetSuffix: "\n\nDétails : ",
        updateWord: "mise à jour",
        updatesWord: "mises à jour"
    }
};

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const syncTimeText = document.getElementById('sync-time-text');
const feedContainer = document.getElementById('feed-container');
const loadingState = document.getElementById('loading-state');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const btnResetFilters = document.getElementById('btn-reset-filters');

// Language elements
const langBtnEn = document.getElementById('lang-btn-en');
const langBtnFr = document.getElementById('lang-btn-fr');

// Stats Elements
const statTotalReleases = document.getElementById('stat-total-releases');
const statFeatures = document.getElementById('stat-features');
const statFixes = document.getElementById('stat-fixes');
const statIssues = document.getElementById('stat-issues');

// Filter Chips
const filterChips = document.querySelectorAll('.filter-chips .chip');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const btnModalClose = document.getElementById('btn-modal-close');
const btnCopyTweet = document.getElementById('btn-copy-tweet');
const btnPublishTweet = document.getElementById('btn-publish-tweet');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-count');
const charCounterWrapper = charCounter.parentElement;
const warningLimit = document.getElementById('warning-limit');
const modalOriginalText = document.getElementById('modal-original-text');
const modalUpdateBadge = document.getElementById('modal-update-badge');
const modalUpdateDate = document.getElementById('modal-update-date');
const helperChips = document.querySelectorAll('.helper-chip');

// Active Tweeting State
let activeTweetData = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    // Initial fetch
    loadNotes(false);

    // Event Listeners
    btnRefresh.addEventListener('click', () => loadNotes(true));
    btnResetFilters.addEventListener('click', resetFilters);
    
    // Search
    searchInput.addEventListener('input', handleSearch);
    searchClear.addEventListener('click', clearSearch);

    // Language Toggle Event listeners
    langBtnEn.addEventListener('click', () => handleLanguageChange('en'));
    langBtnFr.addEventListener('click', () => handleLanguageChange('fr'));

    // Filters
    filterChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            currentFilter = chip.getAttribute('data-filter');
            applyFiltersAndSearch();
        });
    });

    // Modal Events
    btnModalClose.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });
    
    // Character limit tracking
    tweetTextarea.addEventListener('input', updateCharCount);
    
    // Helper Hashtags
    helperChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const tag = chip.getAttribute('data-tag');
            insertTag(tag);
        });
    });

    // Modal Actions
    btnCopyTweet.addEventListener('click', copyTweetText);
    btnPublishTweet.addEventListener('click', publishTweet);
});

// Toast Notification System
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    // Icon selection
    let iconSvg = '';
    if (type === 'success') {
        iconSvg = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else {
        iconSvg = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    }
    
    toast.innerHTML = `
        ${iconSvg}
        <span class="toast-message">${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after 3.5s
    setTimeout(() => {
        toast.classList.add('dismissing');
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
    }, 3500);
}

// Language Switch Logic
function handleLanguageChange(lang) {
    if (currentLang === lang) return;
    
    currentLang = lang;
    
    // Toggle active classes on language buttons
    if (lang === 'en') {
        langBtnEn.classList.add('active');
        langBtnFr.classList.remove('active');
    } else {
        langBtnFr.classList.add('active');
        langBtnEn.classList.remove('active');
    }
    
    // Translate static UI elements
    updateStaticUI();
    
    // Load and translate data
    loadNotes(false);
}

// Update Static UI Labels
function updateStaticUI() {
    const trans = uiTranslations[currentLang];
    
    // Header Title & Subtitle
    document.querySelector('.title-details h1').textContent = trans.title;
    document.querySelector('.subtitle').textContent = trans.subtitle;
    document.getElementById('btn-refresh-text').textContent = trans.refreshBtn;
    
    // Stats labels
    const statLabels = document.querySelectorAll('.stat-label');
    statLabels[0].textContent = trans.statTotal;
    statLabels[1].textContent = trans.statFeatures;
    statLabels[2].textContent = trans.statFixes;
    statLabels[3].textContent = trans.statIssues;
    
    // Search Box & Filters
    document.getElementById('search-input').placeholder = trans.searchPlaceholder;
    document.querySelector('.filter-label').textContent = trans.filterLabel;
    document.getElementById('filter-all').textContent = trans.filterAll;
    document.getElementById('filter-feat').textContent = trans.filterFeat;
    document.getElementById('filter-change').textContent = trans.filterChange;
    document.getElementById('filter-fixed').textContent = trans.filterFixed;
    document.getElementById('filter-dep').textContent = trans.filterDep;
    document.getElementById('filter-issue').textContent = trans.filterIssue;
    
    // Empty State
    document.querySelector('#empty-state h2').textContent = trans.emptyTitle;
    document.querySelector('#empty-state p').textContent = trans.emptyDesc;
    document.getElementById('btn-reset-filters').textContent = trans.emptyReset;
    
    // Footer
    document.querySelector('.app-footer p').textContent = trans.footerText;
    
    // Modal Text
    document.querySelector('.modal-title-wrapper h2').textContent = trans.modalTitle;
    document.querySelector('.composer-container label').textContent = trans.modalTextLabel;
    document.querySelector('.tag-helper .helper-label').textContent = trans.modalTagLabel;
    document.getElementById('warning-limit').textContent = trans.modalLimitWarning;
    document.querySelector('#btn-copy-tweet span').textContent = trans.modalCopyBtn;
    document.querySelector('#btn-publish-tweet span').textContent = trans.modalPublishBtn;
}

// Fetch Notes from API
async function loadNotes(forceRefresh = false) {
    toggleLoadingState(true);
    
    try {
        const url = `/api/release-notes?lang=${currentLang}${forceRefresh ? '&force_refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success' || result.status === 'error_fallback') {
            releaseNotes = result.data || [];
            
            // Format last synced text
            if (result.last_fetched) {
                const date = new Date(result.last_fetched);
                syncTimeText.textContent = `${uiTranslations[currentLang].syncedText}${date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            }

            if (result.status === 'error_fallback') {
                showToast(result.message, 'error');
            } else if (forceRefresh) {
                showToast(uiTranslations[currentLang].toastRefreshSuccess);
            }
            
            calculateStats();
            applyFiltersAndSearch();
        } else {
            throw new Error(result.message || "Failed to load release notes");
        }
        
    } catch (error) {
        console.error("Failed to load release notes:", error);
        showToast(`Error: ${error.message}`, 'error');
        
        // Show empty state if we have no data
        if (releaseNotes.length === 0) {
            emptyState.style.display = 'block';
            feedContainer.style.display = 'none';
        }
    } finally {
        toggleLoadingState(false);
    }
}

// Toggle loading spinner and skeletons
function toggleLoadingState(isLoading) {
    if (isLoading) {
        btnRefresh.classList.add('loading');
        btnRefresh.disabled = true;
        loadingState.style.display = 'block';
        feedContainer.style.display = 'none';
        emptyState.style.display = 'none';
        syncTimeText.textContent = uiTranslations[currentLang].checkingFeed;
    } else {
        btnRefresh.classList.remove('loading');
        btnRefresh.disabled = false;
        loadingState.style.display = 'none';
        feedContainer.style.display = 'block';
    }
}

// Calculate Stats for Dashboard (Matches against translated strings or original backend keys)
function calculateStats() {
    let totalUpdates = 0;
    let features = 0;
    let fixes = 0;
    let issues = 0;
    
    releaseNotes.forEach(entry => {
        if (entry.updates) {
            totalUpdates += entry.updates.length;
            entry.updates.forEach(up => {
                const type = up.type.toLowerCase();
                // Check for both English and French categories
                if (type === 'feature' || type === 'general' || type === 'nouveauté' || type === 'général' || type === 'fonctionnalité') {
                    features++;
                } else if (type === 'fixed' || type === 'change' || type === 'correction' || type === 'modification' || type === 'corrigé') {
                    fixes++;
                } else if (type === 'issue' || type === 'deprecated' || type === 'problème' || type === 'obsolète' || type === 'obsolescence') {
                    issues++;
                }
            });
        }
    });
    
    statTotalReleases.textContent = totalUpdates;
    statFeatures.textContent = features;
    statFixes.textContent = fixes;
    statIssues.textContent = issues;
}

// Handle Search Inputs
function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    if (searchQuery.length > 0) {
        searchClear.style.display = 'block';
    } else {
        searchClear.style.display = 'none';
    }
    applyFiltersAndSearch();
}

function clearSearch() {
    searchInput.value = '';
    searchQuery = '';
    searchClear.style.display = 'none';
    applyFiltersAndSearch();
}

function resetFilters() {
    clearSearch();
    currentFilter = 'all';
    filterChips.forEach(c => c.classList.remove('active'));
    document.getElementById('filter-all').classList.add('active');
    applyFiltersAndSearch();
}

// Filter and Search Algorithm
function applyFiltersAndSearch() {
    filteredNotes = [];
    
    // Translate filters locally for selection mapping
    // Map values of data-filter (which are in English: 'Feature', 'Change', etc.)
    const categoryMapping = {
        'Feature': ['feature', 'nouveauté', 'fonctionnalité', 'général', 'general'],
        'Change': ['change', 'modification'],
        'Fixed': ['fixed', 'corrigé', 'correction'],
        'Deprecated': ['deprecated', 'obsolète'],
        'Issue': ['issue', 'problème']
    };
    
    releaseNotes.forEach(entry => {
        const matchedUpdates = entry.updates.filter(up => {
            // Category check
            let matchesCategory = false;
            if (currentFilter === 'all') {
                matchesCategory = true;
            } else {
                const targetTypes = categoryMapping[currentFilter] || [currentFilter.toLowerCase()];
                matchesCategory = targetTypes.includes(up.type.toLowerCase());
            }
            
            // Search text check
            const textToSearch = `${up.type} ${up.text_content} ${entry.date}`.toLowerCase();
            const matchesSearch = !searchQuery || textToSearch.includes(searchQuery);
            
            return matchesCategory && matchesSearch;
        });
        
        if (matchedUpdates.length > 0) {
            filteredNotes.push({
                ...entry,
                updates: matchedUpdates
            });
        }
    });
    
    renderFeed();
}

// Render the feed HTML
function renderFeed() {
    feedContainer.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    const trans = uiTranslations[currentLang];
    
    filteredNotes.forEach((entry, idx) => {
        const dateGroup = document.createElement('div');
        dateGroup.className = 'date-group';
        dateGroup.style.animationDelay = `${idx * 0.05}s`;
        
        const dateHeader = document.createElement('div');
        dateHeader.className = 'date-header';
        
        const updateWord = entry.updates.length > 1 ? trans.updatesWord : trans.updateWord;
        dateHeader.innerHTML = `
            <h2>${entry.date}</h2>
            <span class="date-badge">${entry.updates.length} ${updateWord}</span>
        `;
        
        const cardsContainer = document.createElement('div');
        cardsContainer.className = 'update-cards-container';
        
        entry.updates.forEach(up => {
            const card = document.createElement('div');
            
            // Map type string to english base for class selection
            let baseType = 'general';
            const typeLower = up.type.toLowerCase();
            if (typeLower.includes('feature') || typeLower.includes('nouveaut') || typeLower.includes('fonctionnalit')) baseType = 'feature';
            else if (typeLower.includes('change') || typeLower.includes('modific')) baseType = 'change';
            else if (typeLower.includes('fix') || typeLower.includes('corrig') || typeLower.includes('correct')) baseType = 'fixed';
            else if (typeLower.includes('deprec') || typeLower.includes('obsol')) baseType = 'deprecated';
            else if (typeLower.includes('issue') || typeLower.includes('probl')) baseType = 'issue';
            
            card.className = `update-card type-${baseType}`;
            
            const badgeClass = `tag-${baseType}`;
            
            card.innerHTML = `
                <div class="card-header">
                    <span class="category-tag ${badgeClass}">${up.type}</span>
                    <div class="btn-card-actions">
                        <button class="btn-share-tweet" onclick="prepareTweet('${entry.date}', '${up.id}')" aria-label="Compose tweet for this update">
                            <svg viewBox="0 0 24 24" fill="currentColor" class="icon" style="width:14px; height:14px;">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Share</span>
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${up.html_content}
                </div>
            `;
            cardsContainer.appendChild(card);
        });
        
        dateGroup.appendChild(dateHeader);
        dateGroup.appendChild(cardsContainer);
        feedContainer.appendChild(dateGroup);
    });
}

// Find specific update helper
function findUpdateById(id) {
    for (const entry of releaseNotes) {
        for (const up of entry.updates) {
            if (up.id === id) {
                return { entry, update: up };
            }
        }
    }
    return null;
}

// Tweet Composer Logic
window.prepareTweet = function(dateStr, updateId) {
    const data = findUpdateById(updateId);
    if (!data) return;
    
    activeTweetData = data;
    const trans = uiTranslations[currentLang];
    
    // Set up modal display content
    modalUpdateBadge.textContent = data.update.type;
    
    let baseType = 'general';
    const typeLower = data.update.type.toLowerCase();
    if (typeLower.includes('feature') || typeLower.includes('nouveaut') || typeLower.includes('fonctionnalit')) baseType = 'feature';
    else if (typeLower.includes('change') || typeLower.includes('modific')) baseType = 'change';
    else if (typeLower.includes('fix') || typeLower.includes('corrig') || typeLower.includes('correct')) baseType = 'fixed';
    else if (typeLower.includes('deprec') || typeLower.includes('obsol')) baseType = 'deprecated';
    else if (typeLower.includes('issue') || typeLower.includes('probl')) baseType = 'issue';
    
    modalUpdateBadge.className = `preview-badge tag-${baseType}`;
    modalUpdateDate.textContent = dateStr;
    modalOriginalText.textContent = data.update.text_content;
    
    // Create pre-composed tweet
    const cleanText = data.update.text_content;
    
    const hashtagText = " #BigQuery #GoogleCloud";
    const linkText = `${trans.tweetSuffix}${data.entry.link}`;
    
    // Prefix composition
    let tweetPrefix = "";
    if (baseType === 'general') {
        tweetPrefix = trans.tweetPrefixGeneral;
    } else {
        tweetPrefix = trans.tweetPrefix.replace("{type}", data.update.type);
    }
    
    const maxTextLen = 280 - tweetPrefix.length - hashtagText.length - 25; // 25 padding for link & spacing
    
    let truncatedText = cleanText;
    if (cleanText.length > maxTextLen) {
        truncatedText = cleanText.substring(0, maxTextLen - 3) + "...";
    }
    
    const finalTweet = `${tweetPrefix}${truncatedText}${hashtagText}${linkText}`;
    
    tweetTextarea.value = finalTweet;
    
    // Open Modal
    openTweetModal();
};

function openTweetModal() {
    tweetModal.style.display = 'flex';
    setTimeout(() => {
        tweetModal.classList.add('open');
        tweetTextarea.focus();
        updateCharCount();
    }, 10);
    tweetModal.setAttribute('aria-hidden', 'false');
}

function closeTweetModal() {
    tweetModal.classList.remove('open');
    setTimeout(() => {
        tweetModal.style.display = 'none';
    }, 300);
    tweetModal.setAttribute('aria-hidden', 'true');
    activeTweetData = null;
}

// Update real-time char count
function updateCharCount() {
    const text = tweetTextarea.value;
    
    // Twitter counts links as 23 characters. We should reflect this in our counter.
    const urlPattern = /https?:\/\/[^\s]+/g;
    let urlMatches = text.match(urlPattern);
    
    let simulatedLength = text.length;
    if (urlMatches) {
        urlMatches.forEach(match => {
            simulatedLength = simulatedLength - match.length + 23;
        });
    }
    
    charCounter.textContent = simulatedLength;
    
    if (simulatedLength > 280) {
        charCounterWrapper.classList.add('error');
        warningLimit.style.display = 'block';
    } else {
        charCounterWrapper.classList.remove('error');
        warningLimit.style.display = 'none';
    }
}

// Insert tag at cursor position
function insertTag(tag) {
    const startPos = tweetTextarea.selectionStart;
    const endPos = tweetTextarea.selectionEnd;
    const text = tweetTextarea.value;
    
    const beforeText = text.substring(0, startPos);
    const afterText = text.substring(endPos, text.length);
    const spaceBefore = beforeText.endsWith(' ') || beforeText.length === 0 ? '' : ' ';
    const spaceAfter = afterText.startsWith(' ') || afterText.length === 0 ? '' : ' ';
    
    tweetTextarea.value = beforeText + spaceBefore + tag + spaceAfter + afterText;
    
    const newCursorPos = startPos + spaceBefore.length + tag.length + spaceAfter.length;
    tweetTextarea.selectionStart = newCursorPos;
    tweetTextarea.selectionEnd = newCursorPos;
    
    tweetTextarea.focus();
    updateCharCount();
}

// Copy Tweet to Clipboard
function copyTweetText() {
    const text = tweetTextarea.value;
    const trans = uiTranslations[currentLang];
    
    navigator.clipboard.writeText(text).then(() => {
        showToast(trans.toastCopied);
    }).catch(err => {
        console.error("Clipboard copy failed:", err);
        showToast(trans.toastCopyFailed, 'error');
    });
}

// Publish Tweet via Twitter Web Intent
function publishTweet() {
    const text = tweetTextarea.value;
    const trans = uiTranslations[currentLang];
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    
    window.open(tweetUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
    showToast(trans.toastOpenX);
    closeTweetModal();
}
