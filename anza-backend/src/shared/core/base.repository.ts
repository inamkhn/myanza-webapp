import { Client } from "@elastic/elasticsearch";

export abstract class BaseElasticRepository<T> {
  protected client: Client;
  protected index: string;

  constructor(client: Client, index: string) {
    this.client = client;
    this.index = index;
  }

  async createIndex(body: Record<string, any>) {
    const exists = await this.client.indices.exists({ index: this.index });
    if (exists) return;
    await this.client.indices.create({
      index: this.index,
      body,
    });
  }

  async indexDocument(id: string, doc: T) {
    try {
      return await this.client.index({
        index: this.index,
        id,
        document: doc,
        op_type: "create",
        refresh: false,
      });
    } catch (err: any) {
      if (err?.meta?.statusCode === 409) {
        console.log("Document already exists", id);
        return null;
      }
      throw err;
    }
  }
  async addFieldToIndex(fieldName: string, mapping: any) {
    return this.client.indices.putMapping({
      index: this.index,
      body: {
        properties: {
          [fieldName]: mapping,
        },
      },
    });
  }

  async updateDocument(id: string, doc: Partial<T>) {
    return this.client.update({
      index: this.index,
      id,
      doc,
      refresh: true,
    });
  }

  async deleteDocument(id: string) {
    return this.client.delete({
      index: this.index,
      id,
      refresh: true,
    });
  }
  async updateByQuery(query: any) {
    return this.client.updateByQuery(query);
  }

  async search(query: Record<string, any>, limit = 10, cursor?: { createdAt: any; id: string } | null) {
    return this.client.search({
      index: this.index,
      body: {
        query,
        size: limit,
        ...(cursor && { search_after: [cursor.createdAt, cursor.id] }), 
        sort: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],
      },
    });
  }
}
