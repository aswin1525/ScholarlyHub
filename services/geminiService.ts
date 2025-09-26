import { GoogleGenAI, Type } from "@google/genai";
import { Paper } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const responseSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING, description: 'A unique identifier, preferably arXiv ID or DOI.' },
      title: { type: Type.STRING },
      authors: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING }
          }
        }
      },
      abstract: { type: Type.STRING },
      publicationDate: { type: Type.STRING, description: 'In YYYY-MM-DD format.' },
      category: { type: Type.STRING, description: 'e.g., cs.AI, physics.hep-th' },
      pdfLink: { type: Type.STRING, description: 'A direct link to the PDF e-print.' }
    },
    required: ['id', 'title', 'authors', 'abstract', 'publicationDate', 'category', 'pdfLink']
  }
};

export const searchPapersByInstitution = async (query: string): Promise<Paper[]> => {
  try {
    const prompt = `Act as a specialized research assistant. Your task is to find the 10 most recent academic papers from "${query}" on arXiv.

First, identify the full official name, common acronyms (like UCB for University of California, Berkeley), and official web domains for the institution "${query}".

Then, use this information to perform a targeted search on arXiv for recent publications affiliated with that institution.

Provide the response as a JSON array. Each paper must have a unique ID (like an arXiv ID), title, authors, abstract, publication date (YYYY-MM-DD), category, and a direct PDF link. Ensure the data is realistic and well-formatted based on actual recent papers.`;
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    const jsonString = response.text;
    const papers = JSON.parse(jsonString);
    
    if (Array.isArray(papers)) {
      return papers;
    } else {
      console.error("Gemini response is not an array:", papers);
      return [];
    }

  } catch (error) {
    console.error("Error fetching papers from Gemini API:", error);
    throw new Error("Failed to fetch research papers. Please try again later.");
  }
};

const suggestionSchema = {
  type: Type.ARRAY,
  items: { type: Type.STRING }
};

export const getSearchSuggestions = async (query: string): Promise<string[]> => {
  if (query.length < 3) return []; // Don't search for very short strings
  try {
    const prompt = `Based on the user's input for a university search ("${query}"), provide a list of up to 5 autocomplete suggestions. These should be names of other well-known universities. Return the response as a simple JSON array of strings. For example, if the input is "berk", you might suggest ["University of California, Berkeley", "Stanford University", "MIT", "Harvard University", "University of Cambridge"].`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: suggestionSchema,
      },
    });

    const jsonString = response.text;
    const suggestions = JSON.parse(jsonString);

    if (Array.isArray(suggestions) && suggestions.every(s => typeof s === 'string')) {
      return suggestions;
    } else {
      console.error("Gemini suggestion response is not an array of strings:", suggestions);
      return [];
    }
  } catch (error) {
    console.error("Error fetching search suggestions:", error);
    // Return an empty array for a better UX, rather than throwing an error.
    return [];
  }
};
