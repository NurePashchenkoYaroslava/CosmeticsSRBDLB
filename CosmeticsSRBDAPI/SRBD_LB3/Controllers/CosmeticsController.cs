using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using System.Data;

namespace CosmeticsAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CosmeticsController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        public CosmeticsController(IConfiguration configuration)
        {
            _configuration = configuration;
        }
        private string GetConnection() => _configuration.GetConnectionString("DefaultConnection");
        // виведення товарів
        [HttpGet("brands-with-products")]
        public async Task<IActionResult> GetBrandsWithProducts()
        {
            var brands = new List<object>();
            try
            {
                using (var conn = new SqlConnection(GetConnection()))
                {
                    await conn.OpenAsync();
                    var brandsQuery = "SELECT BrandID, BrandName, Country FROM Brands";
                    using (var cmd = new SqlCommand(brandsQuery, conn))
                    using (var reader = await cmd.ExecuteReaderAsync())
                    {
                        var brandList = new List<dynamic>();
                        while (await reader.ReadAsync())
                        {
                            brandList.Add(new
                            {
                                BrandID = reader["BrandID"],
                                BrandName = reader["BrandName"],
                                Country = reader["Country"]
                            });
                        }
                        reader.Close();
                        foreach (dynamic brand in brandList)
                        {
                            var products = new List<object>();
                            var prodQuery = "SELECT ProductID, ProductName, Price, Description FROM Products WHERE BrandID = @Bid";
                            using (var prodCmd = new SqlCommand(prodQuery, conn))
                            {
                                prodCmd.Parameters.AddWithValue("@Bid", brand.BrandID);
                                using (var prodReader = await prodCmd.ExecuteReaderAsync())
                                {
                                    while (await prodReader.ReadAsync())
                                    {
                                        products.Add(new
                                        {
                                            ProductID = prodReader["ProductID"],
                                            ProductName = prodReader["ProductName"],
                                            Price = prodReader["Price"],
                                            Description = prodReader["Description"]
                                        });
                                    }
                                }
                            }
                            brands.Add(new { Brand = brand, Products = products });
                        }
                    }
                }
                return Ok(brands);
            }
            catch (Exception ex)
            {
                return StatusCode(500, "Помилка сервера: " + ex.Message);
            }
        }
        // знижка
        [HttpPost("update-category-price")]
        public async Task<IActionResult> UpdateCategoryPrice([FromBody] UpdatePriceRequest request)
        {
            if (request.Percentage > 100)
            {
                return BadRequest(new { message = "Знижка не може бути більшою за 100%!" });
            }

            try
            {
                using (var conn = new SqlConnection(GetConnection()))
                {
                    await conn.OpenAsync();
                    using (var cmd = new SqlCommand("sp_UpdateCategoryPrice", conn))
                    {
                        cmd.CommandType = CommandType.StoredProcedure;
                        cmd.Parameters.AddWithValue("@CategoryName", request.CategoryName);
                        cmd.Parameters.AddWithValue("@Percentage", request.Percentage);

                        await cmd.ExecuteNonQueryAsync();
                    }
                }
                return Ok(new { message = $"Ціни для категорії '{request.CategoryName}' успішно оновлено." });
            }
            catch (SqlException ex)
            {
                if (ex.Number >= 50000 || ex.Class > 10)
                {
                    return BadRequest(new
                    {
                        errorType = "DatabaseValidation",
                        sqlErrorNumber = ex.Number,
                        message = ex.Message
                    });
                }
                return StatusCode(500, ex.Message);
            }
        }

        // Чек за брендом
        [HttpGet("checks-by-brand/{brandName}")]
        public async Task<IActionResult> GetChecksByBrand(string brandName)
        {
            var results = new List<object>();
            try
            {
                using (var conn = new SqlConnection(GetConnection()))
                {
                    await conn.OpenAsync();
                    bool brandExists = false;
                    var checkQuery = "SELECT COUNT(1) FROM Brands WHERE BrandName = @Name";
                    using (var checkCmd = new SqlCommand(checkQuery, conn))
                    {
                        checkCmd.Parameters.AddWithValue("@Name", brandName);
                        int count = (int)await checkCmd.ExecuteScalarAsync();
                        brandExists = count > 0;
                    }
                    if (brandExists)
                    {
                        var query = "SELECT * FROM dbo.fn_GetChecksByBrand(@BrandName)";
                        using (var cmd = new SqlCommand(query, conn))
                        {
                            cmd.Parameters.AddWithValue("@BrandName", brandName);
                            using (var reader = await cmd.ExecuteReaderAsync())
                            {
                                while (await reader.ReadAsync())
                                {
                                    results.Add(new
                                    {
                                        CheckNo = reader["Check_No"] == DBNull.Value ? null : reader["Check_No"],
                                        InfoMessage = reader["InfoMessage"] == DBNull.Value ? null : reader["InfoMessage"]
                                    });
                                }
                            }
                        }
                    }
                    else
                    {
                        var allBrands = new List<string>();
                        var allQuery = "SELECT BrandName FROM Brands";
                        using (var allCmd = new SqlCommand(allQuery, conn))
                        using (var reader = await allCmd.ExecuteReaderAsync())
                        {
                            while (await reader.ReadAsync()) allBrands.Add(reader["BrandName"].ToString());
                        }
                        string suggestion = null;
                        int minDistance = int.MaxValue;

                        foreach (var dbBrand in allBrands)
                        {
                            int dist = ComputeLevenshteinDistance(brandName.ToLower(), dbBrand.ToLower());
                            if (dist < minDistance)
                            {
                                minDistance = dist;
                                suggestion = dbBrand;
                            }
                        }
                        if (minDistance <= 1 && suggestion != null)
                        {
                            results.Add(new { CheckNo = (int?)null, InfoMessage = $"Бренд '{brandName}' не знайдено. Можливо, ви мали на увазі: '{suggestion}'?" });
                        }
                        else
                        {
                            results.Add(new { CheckNo = (int?)null, InfoMessage = $"Бренд '{brandName}' не знайдено. Перевірте правильність написання." });
                        }
                    }
                }
                return Ok(results);
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        // отримати за айді бренд
        [HttpGet("brand-by-product/{productId}")]
        public async Task<IActionResult> GetBrandByProduct(int productId)
        {
            try
            {
                using (var conn = new SqlConnection(GetConnection()))
                {
                    await conn.OpenAsync();
                    var query = "SELECT dbo.fn_GetBrandNameByProductID(@Pid)";

                    using (var cmd = new SqlCommand(query, conn))
                    {
                        cmd.Parameters.AddWithValue("@Pid", productId);
                        var result = await cmd.ExecuteScalarAsync();
                        return Ok(new { ProductName = result });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        // Отримання списку категорій
        [HttpGet("categories")]
        public async Task<IActionResult> GetCategories()
        {
            var categories = new List<string>();
            try
            {
                using (var conn = new SqlConnection(GetConnection()))
                {
                    await conn.OpenAsync();
                    var query = "SELECT CategoryName FROM Categories";
                    using (var cmd = new SqlCommand(query, conn))
                    using (var reader = await cmd.ExecuteReaderAsync())
                    {
                        while (await reader.ReadAsync())
                        {
                            categories.Add(reader["CategoryName"].ToString());
                        }
                    }
                }
                return Ok(categories);
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        // для пошуку бренда
        private int ComputeLevenshteinDistance(string s, string t)
        {
            if (string.IsNullOrEmpty(s)) return string.IsNullOrEmpty(t) ? 0 : t.Length;
            if (string.IsNullOrEmpty(t)) return s.Length;
            int n = s.Length;
            int m = t.Length;
            int[,] d = new int[n + 1, m + 1];
            for (int i = 0; i <= n; d[i, 0] = i++) { }
            for (int j = 0; j <= m; d[0, j] = j++) { }
            for (int i = 1; i <= n; i++)
            {
                for (int j = 1; j <= m; j++)
                {
                    int cost = (t[j - 1] == s[i - 1]) ? 0 : 1;
                    d[i, j] = Math.Min(Math.Min(d[i - 1, j] + 1, d[i, j - 1] + 1), d[i - 1, j - 1] + cost);
                }
            }
            return d[n, m];
        }

    }

    public class UpdatePriceRequest
    {
        public string CategoryName { get; set; }
        public double Percentage { get; set; }
    }
}