from flask import Flask, render_template, jsonify, request
import feedparser
from bs4 import BeautifulSoup
import urllib.parse
from datetime import datetime, timezone
import time
import logging
import json
import os
import hashlib
from deep_translator import GoogleTranslator

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
TRANSLATIONS_FILE = "translations_cache.json"

# In-memory cache for the RSS feed
class FeedCache:
    def __init__(self):
        self.data = None
        self.last_fetched = 0
        self.cache_duration = 3600  # 1 hour in seconds

    def is_expired(self):
        return (time.time() - self.last_fetched) > self.cache_duration

cache = FeedCache()

# Translation Cache Manager
class TranslationManager:
    def __init__(self, cache_file):
        self.cache_file = cache_file
        self.translations = self.load_cache()
        self.translator = GoogleTranslator(source='en', target='fr')

    def load_cache(self):
        if os.path.exists(self.cache_file):
            try:
                with open(self.cache_file, 'r', encoding='utf-8') as f:
                    logger.info(f"Loaded translation cache from {self.cache_file}")
                    return json.load(f)
            except Exception as e:
                logger.error(f"Error loading translations cache: {e}")
        return {}

    def save_cache(self):
        try:
            with open(self.cache_file, 'w', encoding='utf-8') as f:
                json.dump(self.translations, f, ensure_ascii=False, indent=2)
                logger.info(f"Saved translation cache to {self.cache_file}")
        except Exception as e:
            logger.error(f"Error saving translations cache: {e}")

    def translate(self, text):
        if not text:
            return ""
        
        # Calculate MD5 hash of text to use as key
        key = hashlib.md5(text.encode('utf-8')).hexdigest()
        
        if key in self.translations:
            return self.translations[key]
        
        try:
            logger.info(f"Translating text to French (cache miss): {text[:50]}...")
            translated = self.translator.translate(text)
            self.translations[key] = translated
            # Save cache on update
            self.save_cache()
            return translated
        except Exception as e:
            logger.error(f"Translation error: {e}")
            return text # Fallback to original text on failure

translator_manager = TranslationManager(TRANSLATIONS_FILE)

def clean_html_links(html_content):
    """
    Ensures all links in the HTML open in a new tab and have proper styles/attributes.
    """
    soup = BeautifulSoup(html_content, 'html.parser')
    for a in soup.find_all('a'):
        a['target'] = '_blank'
        a['rel'] = 'noopener noreferrer'
        a['class'] = 'release-link'
    return str(soup)

def parse_release_notes(feed_xml_url):
    """
    Fetches the RSS feed and parses individual updates.
    """
    logger.info(f"Fetching release notes from {feed_xml_url}")
    feed = feedparser.parse(feed_xml_url)
    
    if feed.bozo:
        logger.warning("Feed parser encountered non-well-formed XML, but will try to parse anyway.")
        if not feed.entries:
            raise Exception("Failed to parse feed. The XML might be malformed or inaccessible.")
            
    parsed_entries = []
    
    for entry in feed.entries:
        date_str = entry.get('title', 'Unknown Date')
        entry_link = entry.get('link', '')
        
        # Get raw content
        content_val = ""
        if 'content' in entry and len(entry.content) > 0:
            content_val = entry.content[0].value
        elif 'summary' in entry:
            content_val = entry.summary
            
        # Parse content and split by <h3> tag
        soup = BeautifulSoup(content_val, 'html.parser')
        
        updates = []
        current_type = None
        current_html = []
        update_counter = 0
        
        for child in soup.contents:
            if hasattr(child, 'name') and child.name == 'h3':
                if current_type and current_html:
                    html_str = "".join(str(c) for c in current_html).strip()
                    clean_html = clean_html_links(html_str)
                    text_str = BeautifulSoup(html_str, 'html.parser').get_text().strip()
                    
                    updates.append({
                        "id": f"{date_str.replace(' ', '_')}_{update_counter}",
                        "type": current_type,
                        "html_content": clean_html,
                        "text_content": text_str
                    })
                    update_counter += 1
                
                current_type = child.get_text().strip()
                current_html = []
            elif current_type:
                current_html.append(child)
                
        if current_type and current_html:
            html_str = "".join(str(c) for c in current_html).strip()
            clean_html = clean_html_links(html_str)
            text_str = BeautifulSoup(html_str, 'html.parser').get_text().strip()
            
            updates.append({
                "id": f"{date_str.replace(' ', '_')}_{update_counter}",
                "type": current_type,
                "html_content": clean_html,
                "text_content": text_str
            })
            
        if not updates and content_val:
            clean_html = clean_html_links(content_val)
            text_str = BeautifulSoup(content_val, 'html.parser').get_text().strip()
            updates.append({
                "id": f"{date_str.replace(' ', '_')}_0",
                "type": "General",
                "html_content": clean_html,
                "text_content": text_str
            })
            
        parsed_entries.append({
            "date": date_str,
            "link": entry_link,
            "updates": updates
        })
        
    return parsed_entries

def translate_feed(entries):
    """
    Translates feed entries from English to French using cached translations.
    """
    logger.info("Translating release notes feed to French...")
    translated_entries = []
    
    # Map for common categories to translate them consistently & instantly
    category_map = {
        "Feature": "Fonctionnalité",
        "Change": "Modification",
        "Fixed": "Corrigé",
        "Deprecated": "Obsolète",
        "Issue": "Problème",
        "General": "Général"
    }
    
    for entry in entries:
        # Translate date (e.g. "June 15, 2026" -> "15 juin 2026")
        translated_date = translator_manager.translate(entry["date"])
        
        translated_updates = []
        for up in entry["updates"]:
            # Translate type
            orig_type = up["type"]
            translated_type = category_map.get(orig_type, translator_manager.translate(orig_type))
            
            # Translate HTML and Text content
            translated_html = translator_manager.translate(up["html_content"])
            translated_text = translator_manager.translate(up["text_content"])
            
            translated_updates.append({
                "id": up["id"],
                "type": translated_type,
                "html_content": translated_html,
                "text_content": translated_text
            })
            
        translated_entries.append({
            "date": translated_date,
            "link": entry["link"],
            "updates": translated_updates
        })
        
    return translated_entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('force_refresh', 'false').lower() == 'true'
    lang = request.args.get('lang', 'en').lower()
    
    # Check cache expiration or force reload
    if force_refresh or cache.data is None or cache.is_expired():
        try:
            cache.data = parse_release_notes(FEED_URL)
            cache.last_fetched = time.time()
            logger.info("Successfully refreshed release notes feed and updated cache.")
        except Exception as e:
            logger.error(f"Error fetching/parsing feed: {str(e)}")
            if cache.data is not None:
                # Return stale cache in case of error
                feed_data = cache.data
                if lang == 'fr':
                    feed_data = translate_feed(feed_data)
                    
                return jsonify({
                    "status": "error_fallback",
                    "message": f"Failed to refresh feed: {str(e)}. Displaying cached data.",
                    "last_fetched": datetime.fromtimestamp(cache.last_fetched, tz=timezone.utc).isoformat(),
                    "data": feed_data
                })
            else:
                return jsonify({
                    "status": "error",
                    "message": f"Failed to fetch feed: {str(e)}"
                }), 500
                
    feed_data = cache.data
    if lang == 'fr':
        try:
            feed_data = translate_feed(feed_data)
        except Exception as e:
            logger.error(f"Error translating feed: {e}")
            # Fallback to English on translation failure
            
    return jsonify({
        "status": "success",
        "last_fetched": datetime.fromtimestamp(cache.last_fetched, tz=timezone.utc).isoformat(),
        "data": feed_data
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
