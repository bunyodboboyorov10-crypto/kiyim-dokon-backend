/**
 * STYLESTORE — OpenAPI 3.0 / Swagger Specification
 * Ready to sync with external Swagger specs, Postman, Insomnia, or API gateways
 */
const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'STYLESTORE Fashion E-Commerce & Retail API',
    version: '1.0.0',
    description:
      'Comprehensive REST API documentation for STYLESTORE — Multi-Branch Fashion E-commerce, Inventory, Auth, Orders, and Management System.',
    contact: {
      name: 'STYLESTORE Architecture Team',
      email: 'dev@stylestore.luxury',
    },
  },
  servers: [
    {
      url: '/api',
      description: 'Current Environment API (Relative Proxy)',
    },
    {
      url: 'http://localhost:5000/api',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT access token (e.g. Bearer eyJhbGciOi...)',
      },
    },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { type: 'object' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Resource not found or validation error' },
          error: { type: 'string' },
        },
      },
      Product: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '6745f1b2c4e8a1d2e3f4a5b6' },
          name: { type: 'string', example: 'Tailored Cashmere Overcoat' },
          slug: { type: 'string', example: 'tailored-cashmere-overcoat' },
          brand: { type: 'string', example: 'MASSIMO DUTTI' },
          department: { type: 'string', enum: ['Men', 'Women', 'Kids'], example: 'Men' },
          category: { type: 'string', example: '6745f1b2c4e8a1d2e3f4a5b0' },
          price: { type: 'number', example: 450 },
          salePrice: { type: 'number', nullable: true, example: 380 },
          description: { type: 'string', example: 'Crafted from ultra-soft Italian double-faced cashmere.' },
          images: {
            type: 'array',
            items: { type: 'string' },
            example: ['https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=1000'],
          },
          colors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', example: 'Camel' },
                hex: { type: 'string', example: '#C19A6B' },
              },
            },
          },
          sizes: {
            type: 'array',
            items: { type: 'string' },
            example: ['S', 'M', 'L', 'XL'],
          },
          isNewArrival: { type: 'boolean', example: true },
          isBestSeller: { type: 'boolean', example: false },
          isFeatured: { type: 'boolean', example: true },
          rating: { type: 'number', example: 4.9 },
          ratingCount: { type: 'number', example: 38 },
        },
      },
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          firstName: { type: 'string', example: 'John' },
          lastName: { type: 'string', example: 'Doe' },
          email: { type: 'string', example: 'john@example.com' },
          role: { type: 'string', enum: ['SUPER_ADMIN', 'BRANCH_MANAGER', 'SALES_ASSOCIATE', 'CUSTOMER'], example: 'CUSTOMER' },
          branchId: { type: 'string', nullable: true },
        },
      },
      Order: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          orderNumber: { type: 'string', example: 'ORD-20261126-A1B2' },
          customer: { type: 'string' },
          branch: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                product: { type: 'string' },
                color: { type: 'string' },
                size: { type: 'string' },
                quantity: { type: 'number' },
                unitPrice: { type: 'number' },
                totalPrice: { type: 'number' },
              },
            },
          },
          subtotal: { type: 'number' },
          totalAmount: { type: 'number' },
          status: { type: 'string', enum: ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'], example: 'PENDING' },
          paymentStatus: { type: 'string', enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'], example: 'PENDING' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'System health check',
        tags: ['System'],
        responses: {
          200: {
            description: 'API is healthy and online',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'online' },
                    timestamp: { type: 'string' },
                    service: { type: 'string', example: 'STYLESTORE API' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register new customer account',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['firstName', 'lastName', 'email', 'password'],
                properties: {
                  firstName: { type: 'string', example: 'Alexander' },
                  lastName: { type: 'string', example: 'Wright' },
                  email: { type: 'string', example: 'alexander@example.com' },
                  password: { type: 'string', example: 'Secret123!' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Registration successful' },
          400: { description: 'Email already exists or invalid payload' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate user with email and password',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'alexander@example.com' },
                  password: { type: 'string', example: 'Secret123!' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Login successful, returns tokens and user object' },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/google': {
      post: {
        summary: 'Authenticate with Google OAuth 2.0 Credential Token',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['credential'],
                properties: {
                  credential: { type: 'string', description: 'Google JWT token from Google Identity Services' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Google authentication successful' },
        },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get current authenticated user profile',
        tags: ['Authentication'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'User profile retrieved successfully' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/products': {
      get: {
        summary: 'List products with multi-filtering and pagination',
        tags: ['Products'],
        parameters: [
          { name: 'department', in: 'query', schema: { type: 'string', enum: ['Men', 'Women', 'Kids'] } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'brand', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'price-asc', 'price-desc', 'rating'] } },
        ],
        responses: {
          200: {
            description: 'Filtered list of products',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Product' },
                    },
                    meta: {
                      type: 'object',
                      properties: {
                        total: { type: 'integer', example: 49 },
                        page: { type: 'integer', example: 1 },
                        limit: { type: 'integer', example: 12 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        summary: 'Create a new product (Admin / Staff)',
        tags: ['Products'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Product' },
            },
          },
        },
        responses: {
          201: { description: 'Product created successfully' },
        },
      },
    },
    '/products/{id}': {
      get: {
        summary: 'Get single product by ID or Slug',
        tags: ['Products'],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Product details' },
          404: { description: 'Product not found' },
        },
      },
      put: {
        summary: 'Update product by ID',
        tags: ['Products'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Product updated successfully' },
        },
      },
      delete: {
        summary: 'Delete product by ID',
        tags: ['Products'],
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Product deleted' },
        },
      },
    },
    '/categories': {
      get: {
        summary: 'List all product categories',
        tags: ['Categories'],
        responses: {
          200: { description: 'Category list' },
        },
      },
    },
    '/branches': {
      get: {
        summary: 'List all physical boutique branches',
        tags: ['Branches'],
        responses: {
          200: { description: 'Boutique branches list' },
        },
      },
    },
    '/orders': {
      get: {
        summary: 'List all orders (Admin / Branch Staff)',
        tags: ['Orders'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Orders retrieved' },
        },
      },
      post: {
        summary: 'Create new customer order (E-commerce Checkout)',
        tags: ['Orders'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['items', 'branchId', 'customerInfo'],
                properties: {
                  branchId: { type: 'string' },
                  items: { type: 'array' },
                  customerInfo: { type: 'object' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Order created successfully' },
        },
      },
    },
    '/favorites': {
      get: {
        summary: 'Get customer wishlist / favorites',
        tags: ['Customer Favorites'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Wishlist items retrieved' },
        },
      },
    },
    '/favorites/toggle': {
      post: {
        summary: 'Toggle product wishlist status (add/remove)',
        tags: ['Customer Favorites'],
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['productId'],
                properties: {
                  productId: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Wishlist status toggled' },
        },
      },
    },
    '/inventory': {
      get: {
        summary: 'List stock and SKU inventory across branches',
        tags: ['Inventory'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Inventory stock list' },
        },
      },
    },
    '/reports/dashboard': {
      get: {
        summary: 'Get retail KPI dashboard metrics and sales stats',
        tags: ['Reports & Analytics'],
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Dashboard KPI metrics' },
        },
      },
    },
  },
};

module.exports = swaggerDocument;
