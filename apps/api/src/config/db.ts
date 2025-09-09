import { getDatabase } from '../repository/db';

// Re-export database connection for repository use
export const db = {
  query: async (query: any, values?: any[]) => {
    const database = getDatabase();
    if (!database) {
      throw new Error('Database not initialized');
    }
    
    let result: any[];
    
    // Handle both template literal and plain query string
    if (typeof query === 'string') {
      result = await database.unsafe(query, values);
      return { rows: result };
    } else if (query.strings) {
      // Build query with placeholders
      let queryStr = query.strings[0] || '';
      for (let i = 0; i < query.values.length; i++) {
        queryStr += `$${i + 1}${query.strings[i + 1] || ''}`;
      }
      result = await database.unsafe(queryStr, query.values);
      return { rows: result };
    } else {
      // Direct SQL query
      result = await database`${query}`;
      return { rows: result };
    }
  },
};

// Export sql tagged template literal helper
export const sql = (strings: TemplateStringsArray, ...values: any[]) => {
  return { strings, values };
};